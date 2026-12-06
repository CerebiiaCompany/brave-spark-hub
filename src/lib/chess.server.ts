// Campeonato de ajedrez: escrituras del servidor. Cada función recibe el id del usuario ya verificado
// y es la única vía para cambiar campeonatos y partidas (las tablas no aceptan escrituras del navegador).
import { Chess } from "chess.js";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { ABSENCE_MS, CLOCK_MS, groupMatches, groupsFor, nextStage, type Phase, type Result, type TMatch } from "@/lib/chess-tournament";

export type ChessOutcome = { ok: true; id?: string } | { ok: false; error: string };
const fail = (error: string): ChessOutcome => ({ ok: false, error });
const done = (id?: string): ChessOutcome => (id ? { ok: true, id } : { ok: true });

async function ensureProfile(userId: string, name: string) {
  await supabaseAdmin.from("profiles").upsert({ id: userId, display_name: name.slice(0, 60) || "Participante" }, { onConflict: "id", ignoreDuplicates: true });
}

export async function createTournament(userId: string, displayName: string, name: string, size: number): Promise<ChessOutcome> {
  await ensureProfile(userId, displayName);
  const { data, error } = await supabaseAdmin.from("chess_tournaments").insert({ name, size, created_by: userId }).select("id").single();
  if (error || !data) return fail("No se pudo crear el campeonato");
  await supabaseAdmin.from("chess_entries").insert({ tournament_id: data.id, user_id: userId });
  return done(data.id);
}

function shuffle<T>(list: T[]): T[] {
  const out = [...list];
  const rnd = new Uint32Array(out.length);
  crypto.getRandomValues(rnd);
  for (let i = out.length - 1; i > 0; i--) { const j = (rnd[i] ?? 0) % (i + 1); const a = out[i]; const b = out[j]; if (a !== undefined && b !== undefined) { out[i] = b; out[j] = a; } }
  return out;
}

export async function joinTournament(userId: string, displayName: string, tournamentId: string): Promise<ChessOutcome> {
  await ensureProfile(userId, displayName);
  const { data: t } = await supabaseAdmin.from("chess_tournaments").select("id, size, status").eq("id", tournamentId).maybeSingle();
  if (!t) return fail("El campeonato no existe");
  if (t.status !== "inscripcion") return fail("Las inscripciones ya cerraron");
  const { count: before } = await supabaseAdmin.from("chess_entries").select("user_id", { count: "exact", head: true }).eq("tournament_id", tournamentId);
  if ((before ?? 0) >= t.size) return fail("El campeonato ya está completo");
  const { error } = await supabaseAdmin.from("chess_entries").insert({ tournament_id: tournamentId, user_id: userId });
  if (error) return fail(error.code === "23505" ? "Ya estás inscrito" : "No se pudo completar la inscripción");
  const { data: entries } = await supabaseAdmin.from("chess_entries").select("user_id, joined_at").eq("tournament_id", tournamentId).order("joined_at");
  const ids = (entries ?? []).map((e) => e.user_id);
  if (ids.length > t.size && ids.indexOf(userId) >= t.size) {
    await supabaseAdmin.from("chess_entries").delete().eq("tournament_id", tournamentId).eq("user_id", userId);
    return fail("El campeonato se completó justo antes");
  }
  if (ids.length >= t.size) {
    // Solo una petición logra cerrar la inscripción: ella sortea los grupos y crea las partidas.
    const { data: started } = await supabaseAdmin.from("chess_tournaments").update({ status: "grupos", started_at: new Date().toISOString() }).eq("id", tournamentId).eq("status", "inscripcion").select("id");
    if (started?.length) {
      const order = shuffle(ids.slice(0, t.size));
      const groups = groupsFor(order);
      for (const [grp, members] of Object.entries(groups)) {
        for (const id of members) await supabaseAdmin.from("chess_entries").update({ grp, seed: order.indexOf(id) }).eq("tournament_id", tournamentId).eq("user_id", id);
      }
      await insertMatches(tournamentId, groupMatches(groups));
    }
  }
  return done(tournamentId);
}

async function insertMatches(tournamentId: string, matches: TMatch[]) {
  if (!matches.length) return;
  await supabaseAdmin.from("chess_matches").upsert(
    matches.map((m) => ({ tournament_id: tournamentId, phase: m.phase, grp: m.grp, round: m.round, slot: m.slot, white_id: m.white, black_id: m.black, white_ms: CLOCK_MS, black_ms: CLOCK_MS })),
    { onConflict: "tournament_id,phase,slot", ignoreDuplicates: true },
  );
}

export async function leaveTournament(userId: string, tournamentId: string): Promise<ChessOutcome> {
  const { data: t } = await supabaseAdmin.from("chess_tournaments").select("status").eq("id", tournamentId).maybeSingle();
  if (!t) return fail("El campeonato no existe");
  if (t.status !== "inscripcion") return fail("El campeonato ya empezó: no puedes retirarte");
  await supabaseAdmin.from("chess_entries").delete().eq("tournament_id", tournamentId).eq("user_id", userId);
  const { count } = await supabaseAdmin.from("chess_entries").select("user_id", { count: "exact", head: true }).eq("tournament_id", tournamentId);
  if (!count) await supabaseAdmin.from("chess_tournaments").delete().eq("id", tournamentId).eq("status", "inscripcion");
  return done();
}

/** Tras cada resultado: crea la fase siguiente o corona al campeón. */
async function progress(tournamentId: string) {
  const [{ data: entries }, { data: rows }] = await Promise.all([
    supabaseAdmin.from("chess_entries").select("user_id, grp, seed").eq("tournament_id", tournamentId).order("seed"),
    supabaseAdmin.from("chess_matches").select("phase, grp, round, slot, white_id, black_id, result").eq("tournament_id", tournamentId),
  ]);
  const groups: Record<string, string[]> = {};
  for (const e of entries ?? []) if (e.grp) (groups[e.grp] ??= []).push(e.user_id);
  const matches: TMatch[] = (rows ?? []).map((m) => ({ phase: m.phase as Phase, grp: m.grp, round: m.round, slot: m.slot, white: m.white_id, black: m.black_id, result: m.result as Result | null }));
  const stage = nextStage(groups, matches);
  await insertMatches(tournamentId, stage.add);
  await supabaseAdmin.from("chess_tournaments").update({
    status: stage.status, champion_id: stage.champion, ...(stage.status === "terminado" ? { finished_at: new Date().toISOString() } : {}),
  }).eq("id", tournamentId).neq("status", "terminado");
}

async function finish(matchId: string, tournamentId: string, result: Result, reason: string, extra: Record<string, unknown> = {}): Promise<ChessOutcome> {
  const { data } = await supabaseAdmin.from("chess_matches")
    .update({ ...extra, status: "terminada", result, reason, turn_started_at: null, draw_offer_by: null, finished_at: new Date().toISOString(), updated_at: new Date().toISOString() })
    .eq("id", matchId).neq("status", "terminada").select("id");
  if (data?.length) await progress(tournamentId);
  return done();
}

async function loadMatch(matchId: string) {
  const { data } = await supabaseAdmin.from("chess_matches").select("*").eq("id", matchId).maybeSingle();
  return data;
}
const sideOf = (m: { white_id: string; black_id: string }, userId: string) => (m.white_id === userId ? "w" : m.black_id === userId ? "b" : null);
const NOT_PLAYER = "Solo los jugadores de esta partida pueden hacer eso";

/** El jugador se presenta al tablero; la partida y el reloj empiezan cuando están los dos. */
export async function readyUp(userId: string, matchId: string): Promise<ChessOutcome> {
  const m = await loadMatch(matchId);
  if (!m) return fail("La partida no existe");
  const side = sideOf(m, userId);
  if (!side) return fail(NOT_PLAYER);
  if (m.status !== "pendiente") return done();
  const now = new Date().toISOString();
  const mine = side === "w" ? { white_ready_at: m.white_ready_at ?? now } : { black_ready_at: m.black_ready_at ?? now };
  await supabaseAdmin.from("chess_matches").update({ ...mine, updated_at: now }).eq("id", matchId).eq("status", "pendiente");
  const fresh = await loadMatch(matchId);
  if (fresh?.status === "pendiente" && fresh.white_ready_at && fresh.black_ready_at) {
    await supabaseAdmin.from("chess_matches").update({ status: "en_juego", turn_started_at: now, updated_at: now }).eq("id", matchId).eq("status", "pendiente");
  }
  return done();
}

export async function playMove(userId: string, matchId: string, from: string, to: string, promotion: string | undefined): Promise<ChessOutcome> {
  const m = await loadMatch(matchId);
  if (!m) return fail("La partida no existe");
  const side = sideOf(m, userId);
  if (!side) return fail(NOT_PLAYER);
  if (m.status !== "en_juego" || !m.turn_started_at) return fail("La partida no está en juego");
  const game = new Chess();
  for (const san of m.moves) game.move(san);
  if (game.turn() !== side) return fail("No es tu turno");
  const now = Date.now();
  const left = (side === "w" ? m.white_ms : m.black_ms) - (now - Date.parse(m.turn_started_at));
  if (left <= 0) return finish(matchId, m.tournament_id, side === "w" ? "0-1" : "1-0", "tiempo", side === "w" ? { white_ms: 0 } : { black_ms: 0 });
  let san: string;
  try { san = game.move({ from, to, ...(promotion ? { promotion } : {}) }).san; } catch { return fail("Jugada no permitida"); }
  const clock = side === "w" ? { white_ms: left } : { black_ms: left };
  const board = { fen: game.fen(), moves: [...m.moves, san], ply: m.ply + 1, last_from: from, last_to: to, ...clock };
  if (game.isGameOver()) {
    const result: Result = game.isCheckmate() ? (side === "w" ? "1-0" : "0-1") : "1/2-1/2";
    const reason = game.isCheckmate() ? "mate" : game.isStalemate() ? "ahogado" : game.isThreefoldRepetition() ? "repeticion" : game.isInsufficientMaterial() ? "material" : "cincuenta";
    // La posición final solo se guarda si nadie movió antes (misma jugada número `ply`).
    const { data } = await supabaseAdmin.from("chess_matches").update({ ...board, updated_at: new Date(now).toISOString() }).eq("id", matchId).eq("ply", m.ply).eq("status", "en_juego").select("id");
    if (!data?.length) return fail("La posición cambió: intenta de nuevo");
    return finish(matchId, m.tournament_id, result, reason);
  }
  const { data } = await supabaseAdmin.from("chess_matches")
    .update({ ...board, turn_started_at: new Date(now).toISOString(), draw_offer_by: null, updated_at: new Date(now).toISOString() })
    .eq("id", matchId).eq("ply", m.ply).eq("status", "en_juego").select("id");
  return data?.length ? done() : fail("La posición cambió: intenta de nuevo");
}

export async function resign(userId: string, matchId: string): Promise<ChessOutcome> {
  const m = await loadMatch(matchId);
  if (!m) return fail("La partida no existe");
  const side = sideOf(m, userId);
  if (!side) return fail(NOT_PLAYER);
  if (m.status !== "en_juego") return fail("La partida no está en juego");
  return finish(matchId, m.tournament_id, side === "w" ? "0-1" : "1-0", "abandono");
}

/** Ofrecer tablas, aceptar la oferta del rival (`accept`) o rechazarla / retirar la propia. */
export async function drawAction(userId: string, matchId: string, action: "offer" | "accept" | "decline"): Promise<ChessOutcome> {
  const m = await loadMatch(matchId);
  if (!m) return fail("La partida no existe");
  if (!sideOf(m, userId)) return fail(NOT_PLAYER);
  if (m.status !== "en_juego") return fail("La partida no está en juego");
  if (action === "accept") {
    if (!m.draw_offer_by || m.draw_offer_by === userId) return fail("No hay una oferta de tablas del rival");
    return finish(matchId, m.tournament_id, "1/2-1/2", "acuerdo");
  }
  await supabaseAdmin.from("chess_matches").update({ draw_offer_by: action === "offer" ? userId : null, updated_at: new Date().toISOString() }).eq("id", matchId).eq("status", "en_juego");
  return done();
}

/** Cierra la partida si a alguien se le agotó el tiempo, o si el rival no se presentó tras la espera. */
export async function claim(userId: string, matchId: string): Promise<ChessOutcome> {
  const m = await loadMatch(matchId);
  if (!m) return fail("La partida no existe");
  const side = sideOf(m, userId);
  if (!side) return fail(NOT_PLAYER);
  const now = Date.now();
  if (m.status === "en_juego" && m.turn_started_at) {
    const whiteToMove = m.ply % 2 === 0;
    const left = (whiteToMove ? m.white_ms : m.black_ms) - (now - Date.parse(m.turn_started_at));
    if (left > 0) return fail("Todavía queda tiempo en el reloj");
    return finish(matchId, m.tournament_id, whiteToMove ? "0-1" : "1-0", "tiempo", whiteToMove ? { white_ms: 0 } : { black_ms: 0 });
  }
  if (m.status === "pendiente") {
    const mine = side === "w" ? m.white_ready_at : m.black_ready_at;
    const theirs = side === "w" ? m.black_ready_at : m.white_ready_at;
    if (!mine || theirs) return fail("El rival ya está presente");
    if (now - Date.parse(mine) < ABSENCE_MS) return fail("Aún no se cumple el tiempo de espera");
    return finish(matchId, m.tournament_id, side === "w" ? "1-0" : "0-1", "ausencia");
  }
  return fail("La partida ya terminó");
}
