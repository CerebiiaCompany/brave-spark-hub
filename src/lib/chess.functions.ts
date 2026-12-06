import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const id = z.string().uuid();
const square = z.string().regex(/^[a-h][1-8]$/);

/** Nombre visible a partir de la sesión verificada (solo se usa si el perfil aún no existe). */
function nameFrom(claims: unknown): string {
  const c = (claims ?? {}) as { email?: unknown; user_metadata?: Record<string, unknown> };
  const meta = c.user_metadata ?? {};
  const pick = [meta["full_name"], meta["name"]].find((v): v is string => typeof v === "string" && v.trim().length > 0);
  return (pick ?? (typeof c.email === "string" ? c.email.split("@")[0] ?? "" : "")).trim() || "Participante";
}

export const createChessTournament = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ name: z.string().trim().min(4).max(60), size: z.union([z.literal(4), z.literal(8)]) }).parse(d))
  .handler(async ({ data, context }) => {
    const { createTournament } = await import("./chess.server");
    return createTournament(context.userId, nameFrom(context.claims), data.name, data.size);
  });

export const joinChessTournament = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ tournamentId: id }).parse(d))
  .handler(async ({ data, context }) => {
    const { joinTournament } = await import("./chess.server");
    return joinTournament(context.userId, nameFrom(context.claims), data.tournamentId);
  });

export const leaveChessTournament = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ tournamentId: id }).parse(d))
  .handler(async ({ data, context }) => {
    const { leaveTournament } = await import("./chess.server");
    return leaveTournament(context.userId, data.tournamentId);
  });

export const chessMatchAction = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.discriminatedUnion("action", [
    z.object({ action: z.literal("ready"), matchId: id }),
    z.object({ action: z.literal("move"), matchId: id, from: square, to: square, promotion: z.enum(["q", "r", "b", "n"]).optional() }),
    z.object({ action: z.literal("resign"), matchId: id }),
    z.object({ action: z.literal("draw"), matchId: id, draw: z.enum(["offer", "accept", "decline"]) }),
    z.object({ action: z.literal("claim"), matchId: id }),
  ]).parse(d))
  .handler(async ({ data, context }) => {
    const chess = await import("./chess.server");
    switch (data.action) {
      case "ready": return chess.readyUp(context.userId, data.matchId);
      case "move": return chess.playMove(context.userId, data.matchId, data.from, data.to, data.promotion);
      case "resign": return chess.resign(context.userId, data.matchId);
      case "draw": return chess.drawAction(context.userId, data.matchId, data.draw);
      case "claim": return chess.claim(context.userId, data.matchId);
    }
  });
