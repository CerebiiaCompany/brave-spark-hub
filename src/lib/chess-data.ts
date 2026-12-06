// Campeonato de ajedrez: lecturas en vivo (la base solo permite leer; se escribe con las funciones del servidor).
import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type TournamentRow = Database["public"]["Tables"]["chess_tournaments"]["Row"];
export type EntryRow = Database["public"]["Tables"]["chess_entries"]["Row"];
export type MatchRow = Database["public"]["Tables"]["chess_matches"]["Row"];
/** Partida sin la lista de jugadas, para tablas y llaves. */
export type MatchLite = Pick<MatchRow, "id" | "tournament_id" | "phase" | "grp" | "round" | "slot" | "white_id" | "black_id" | "status" | "result" | "reason" | "ply">;
export type Names = Record<string, string>;

const LITE = "id, tournament_id, phase, grp, round, slot, white_id, black_id, status, result, reason, ply";
const channelName = (base: string) => `${base}-${Math.random().toString(36).slice(2)}`;

async function namesOf(ids: string[]): Promise<Names> {
  const unique = [...new Set(ids)];
  if (!unique.length) return {};
  const { data, error } = await supabase.from("profiles").select("id, display_name").in("id", unique);
  if (error) throw error;
  return Object.fromEntries((data ?? []).map((p) => [p.id, p.display_name]));
}

export type LobbyItem = TournamentRow & { players: string[] };

export function useChessLobby(enabled: boolean) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ["chess", "lobby"], enabled,
    queryFn: async (): Promise<{ items: LobbyItem[]; names: Names }> => {
      const { data: ts, error } = await supabase.from("chess_tournaments").select("*").order("created_at", { ascending: false }).limit(40);
      if (error) throw error;
      const ids = (ts ?? []).map((t) => t.id);
      const { data: es, error: e2 } = ids.length ? await supabase.from("chess_entries").select("tournament_id, user_id").in("tournament_id", ids) : { data: [], error: null };
      if (e2) throw e2;
      const names = await namesOf((ts ?? []).flatMap((t) => (t.champion_id ? [t.champion_id] : [])));
      return { items: (ts ?? []).map((t) => ({ ...t, players: (es ?? []).filter((e) => e.tournament_id === t.id).map((e) => e.user_id) })), names };
    },
  });
  useEffect(() => {
    if (!enabled) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => { clearTimeout(timer); timer = setTimeout(() => { void queryClient.invalidateQueries({ queryKey: ["chess", "lobby"] }); }, 300); };
    const channel = supabase.channel(channelName("chess-lobby"))
      .on("postgres_changes", { event: "*", schema: "public", table: "chess_tournaments" }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "chess_entries" }, refresh)
      .subscribe();
    return () => { clearTimeout(timer); void supabase.removeChannel(channel); };
  }, [enabled, queryClient]);
  return query;
}

export type TournamentData = { tournament: TournamentRow; entries: EntryRow[]; matches: MatchLite[]; names: Names };

export function useChessTournament(id: string, enabled: boolean) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ["chess", "tournament", id], enabled,
    queryFn: async (): Promise<TournamentData | null> => {
      const [t, es, ms] = await Promise.all([
        supabase.from("chess_tournaments").select("*").eq("id", id).maybeSingle(),
        supabase.from("chess_entries").select("*").eq("tournament_id", id).order("joined_at"),
        supabase.from("chess_matches").select(LITE).eq("tournament_id", id).order("slot"),
      ]);
      if (t.error) throw t.error; if (es.error) throw es.error; if (ms.error) throw ms.error;
      if (!t.data) return null;
      const names = await namesOf((es.data ?? []).map((e) => e.user_id));
      return { tournament: t.data, entries: es.data ?? [], matches: ms.data ?? [], names };
    },
  });
  useEffect(() => {
    if (!enabled) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => { clearTimeout(timer); timer = setTimeout(() => { void queryClient.invalidateQueries({ queryKey: ["chess", "tournament", id] }); }, 400); };
    const channel = supabase.channel(channelName(`chess-t-${id}`))
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "chess_tournaments", filter: `id=eq.${id}` }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "chess_entries" }, refresh)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "chess_matches", filter: `tournament_id=eq.${id}` }, refresh)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "chess_matches", filter: `tournament_id=eq.${id}` }, refresh)
      .subscribe();
    return () => { clearTimeout(timer); void supabase.removeChannel(channel); };
  }, [enabled, id, queryClient]);
  return query;
}

export type MatchData = { match: MatchRow; names: Names; tournamentName: string };

export function useChessMatch(id: string, enabled: boolean) {
  const queryClient = useQueryClient();
  const key = ["chess", "match", id];
  const query = useQuery({
    queryKey: key, enabled,
    queryFn: async (): Promise<MatchData | null> => {
      const { data: match, error } = await supabase.from("chess_matches").select("*").eq("id", id).maybeSingle();
      if (error) throw error;
      if (!match) return null;
      const [names, t] = await Promise.all([namesOf([match.white_id, match.black_id]), supabase.from("chess_tournaments").select("name").eq("id", match.tournament_id).maybeSingle()]);
      return { match, names, tournamentName: t.data?.name ?? "Campeonato" };
    },
  });
  useEffect(() => {
    if (!enabled) return;
    const channel = supabase.channel(channelName(`chess-m-${id}`))
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "chess_matches", filter: `id=eq.${id}` }, (payload) => {
        const row = payload.new as MatchRow;
        // Una jugada más reciente reemplaza la posición guardada sin volver a consultar.
        queryClient.setQueryData<MatchData | null>(["chess", "match", id], (cur) => (cur && row.ply >= cur.match.ply ? { ...cur, match: { ...cur.match, ...row } } : cur));
      })
      .subscribe((status) => { if (status === "SUBSCRIBED") void queryClient.invalidateQueries({ queryKey: ["chess", "match", id] }); });
    return () => { void supabase.removeChannel(channel); };
  }, [enabled, id, queryClient]);
  return { ...query, refresh: () => queryClient.invalidateQueries({ queryKey: key }) };
}
