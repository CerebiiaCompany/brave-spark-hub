// Campeonato de ajedrez en modo demostración: todo ocurre en memoria, con rivales simulados.
// Mismas reglas que la versión en vivo (chess.server.ts): jugadas validadas con chess.js, relojes y avance de fases.
import { Chess } from "chess.js";
import type { EntryRow, MatchRow, Names, TournamentRow } from "@/lib/chess-data";
import { ABSENCE_MS, CLOCK_MS, groupMatches, groupsFor, nextStage, type Phase, type Result, type TMatch } from "@/lib/chess-tournament";

/** Identificador del participante que usa la demostración. */
export const ME = "yo";
export const MY_RATING = 1200;
export type ChessDemo = { tournaments: TournamentRow[]; entries: EntryRow[]; matches: MatchRow[]; names: Names; ratings: Record<string, number> };
export type DemoOut = { state: ChessDemo; error?: string; id?: string };
type Rnd = () => number;

const BOTS: [string, string, number][] = [
  ["bot-1", "Camila Rojas", 1080], ["bot-2", "Andrés Peñaranda", 1120], ["bot-3", "Valentina Ortiz", 1240], ["bot-4", "Santiago Mora", 1290],
  ["bot-5", "Laura Contreras", 1100], ["bot-6", "Juan David Vera", 1330], ["bot-7", "Mariana Suárez", 1410], ["bot-8", "Felipe Gómez", 1180],
  ["bot-9", "Daniela Carrillo", 1360], ["bot-10", "Sebastián Lizcano", 1050], ["bot-11", "Sofía Bautista", 1460],
];
const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const iso = (ms: number) => new Date(ms).toISOString();
export const isBot = (id: string) => id !== ME;

/** Generador determinista para los datos de muestra. */
function seeded(seed: number): Rnd {
  let a = seed;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const tournament = (id: string, name: string, size: number, now: number): TournamentRow => ({ id, name, size, status: "inscripcion", created_by: ME, champion_id: null, created_at: iso(now), started_at: null, finished_at: null });
const entry = (tournamentId: string, userId: string, now: number): EntryRow => ({ tournament_id: tournamentId, user_id: userId, grp: null, seed: null, joined_at: iso(now) });
const matchRow = (tournamentId: string, m: TMatch): MatchRow => ({
  id: `${tournamentId}-${m.phase}-${m.slot}`, tournament_id: tournamentId, phase: m.phase, grp: m.grp, round: m.round, slot: m.slot, white_id: m.white, black_id: m.black,
  status: "pendiente", result: null, reason: null, fen: START_FEN, moves: [], ply: 0, last_from: null, last_to: null, white_ms: CLOCK_MS, black_ms: CLOCK_MS,
  turn_started_at: null, white_ready_at: null, black_ready_at: null, draw_offer_by: null, finished_at: null, updated_at: iso(0),
});
const patchMatch = (s: ChessDemo, id: string, patch: Partial<MatchRow>): ChessDemo => ({ ...s, matches: s.matches.map((m) => (m.id === id ? { ...m, ...patch } : m)) });
const fail = (state: ChessDemo, error: string): DemoOut => ({ state, error });

/** Resultado simulado entre dos rivales según su puntaje. */
export function simulateResult(white: number, black: number, rnd: Rnd): Result {
  if (rnd() < 0.18) return "1/2-1/2";
  return rnd() < 1 / (1 + 10 ** ((black - white) / 400)) ? "1-0" : "0-1";
}

function start(s: ChessDemo, tournamentId: string, now: number, rnd: Rnd): ChessDemo {
  const ids = s.entries.filter((e) => e.tournament_id === tournamentId).map((e) => e.user_id);
  const order = [...ids];
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const a = order[i]; const b = order[j]; if (a !== undefined && b !== undefined) { order[i] = b; order[j] = a; } }
  const groups = groupsFor(order);
  const grpOf = (id: string) => Object.keys(groups).find((g) => groups[g]?.includes(id)) ?? null;
  return {
    ...s,
    tournaments: s.tournaments.map((t) => (t.id === tournamentId ? { ...t, status: "grupos", started_at: iso(now) } : t)),
    entries: s.entries.map((e) => (e.tournament_id === tournamentId ? { ...e, grp: grpOf(e.user_id), seed: order.indexOf(e.user_id) } : e)),
    matches: [...s.matches, ...groupMatches(groups).map((m) => matchRow(tournamentId, m))],
  };
}

/** Tras cada resultado: simula las partidas entre rivales, crea la fase siguiente o corona al campeón. */
export function advance(s: ChessDemo, tournamentId: string, now: number, rnd: Rnd): ChessDemo {
  let state = s;
  for (let guard = 0; guard < 12; guard++) {
    const mine = state.matches.filter((m) => m.tournament_id === tournamentId);
    const myGroup = mine.filter((m) => m.phase === "grupos" && (m.white_id === ME || m.black_id === ME));
    const doneRounds = new Set(myGroup.filter((m) => m.result).map((m) => m.round));
    const groupOver = myGroup.every((m) => m.result);
    // Las partidas entre rivales de una fecha se resuelven cuando el participante termina la suya.
    const toSim = mine.filter((m) => !m.result && isBot(m.white_id) && isBot(m.black_id) && (m.phase !== "grupos" || groupOver || doneRounds.has(m.round)));
    for (const m of toSim) {
      const result = simulateResult(state.ratings[m.white_id] ?? MY_RATING, state.ratings[m.black_id] ?? MY_RATING, rnd);
      state = patchMatch(state, m.id, { status: "terminada", result, reason: result === "1/2-1/2" ? "acuerdo" : rnd() < 0.5 ? "mate" : "abandono", finished_at: iso(now), ply: 40 + Math.floor(rnd() * 50) });
    }
    const groups: Record<string, string[]> = {};
    for (const e of state.entries.filter((x) => x.tournament_id === tournamentId).sort((x, y) => (x.seed ?? 0) - (y.seed ?? 0))) if (e.grp) (groups[e.grp] ??= []).push(e.user_id);
    const all: TMatch[] = state.matches.filter((m) => m.tournament_id === tournamentId).map((m) => ({ phase: m.phase as Phase, grp: m.grp, round: m.round, slot: m.slot, white: m.white_id, black: m.black_id, result: m.result as Result | null }));
    const stage = nextStage(groups, all);
    state = {
      ...state,
      matches: [...state.matches, ...stage.add.map((m) => matchRow(tournamentId, m))],
      tournaments: state.tournaments.map((t) => (t.id === tournamentId && t.status !== "terminado" ? { ...t, status: stage.status, champion_id: stage.champion, finished_at: stage.status === "terminado" ? iso(now) : null } : t)),
    };
    if (!toSim.length && !stage.add.length) break;
  }
  return state;
}

export function createTournament(s: ChessDemo, name: string, size: number, now: number): DemoOut {
  if (name.trim().length < 4) return fail(s, "Escribe un nombre de al menos 4 letras");
  if (size !== 4 && size !== 8) return fail(s, "El campeonato es de 4 u 8 jugadores");
  const id = `t${s.tournaments.length + 1}-${now}`;
  return { id, state: { ...s, tournaments: [tournament(id, name.trim(), size, now), ...s.tournaments], entries: [...s.entries, entry(id, ME, now)] } };
}

export function joinTournament(s: ChessDemo, tournamentId: string, userId: string, now: number, rnd: Rnd): DemoOut {
  const t = s.tournaments.find((x) => x.id === tournamentId);
  if (!t) return fail(s, "El campeonato no existe");
  if (t.status !== "inscripcion") return fail(s, "Las inscripciones ya cerraron");
  const inside = s.entries.filter((e) => e.tournament_id === tournamentId);
  if (inside.some((e) => e.user_id === userId)) return fail(s, "Ya estás inscrito");
  if (inside.length >= t.size) return fail(s, "El campeonato ya está completo");
  let state: ChessDemo = { ...s, entries: [...s.entries, entry(tournamentId, userId, now)] };
  if (inside.length + 1 >= t.size) state = advance(start(state, tournamentId, now, rnd), tournamentId, now, rnd);
  return { state, id: tournamentId };
}

/** Rival simulado que aún no está inscrito en el campeonato (para completar el cupo). */
export function nextBot(s: ChessDemo, tournamentId: string): string | null {
  const inside = new Set(s.entries.filter((e) => e.tournament_id === tournamentId).map((e) => e.user_id));
  return BOTS.map(([id]) => id).find((id) => !inside.has(id)) ?? null;
}

export function leaveTournament(s: ChessDemo, tournamentId: string): DemoOut {
  const t = s.tournaments.find((x) => x.id === tournamentId);
  if (!t) return fail(s, "El campeonato no existe");
  if (t.status !== "inscripcion") return fail(s, "El campeonato ya empezó: no puedes retirarte");
  return { state: { ...s, entries: s.entries.filter((e) => !(e.tournament_id === tournamentId && e.user_id === ME)) } };
}

const sideOf = (m: MatchRow, userId: string) => (m.white_id === userId ? "w" : m.black_id === userId ? "b" : null);
const NOT_PLAYER = "Solo los jugadores de esta partida pueden hacer eso";

function finish(s: ChessDemo, m: MatchRow, result: Result, reason: string, now: number, rnd: Rnd, extra: Partial<MatchRow> = {}): DemoOut {
  const state = patchMatch(s, m.id, { ...extra, status: "terminada", result, reason, turn_started_at: null, draw_offer_by: null, finished_at: iso(now), updated_at: iso(now) });
  return { state: advance(state, m.tournament_id, now, rnd) };
}

/** Un jugador se presenta al tablero; la partida y el reloj empiezan cuando están los dos. */
export function readyUp(s: ChessDemo, matchId: string, userId: string, now: number): DemoOut {
  const m = s.matches.find((x) => x.id === matchId);
  if (!m) return fail(s, "La partida no existe");
  const side = sideOf(m, userId);
  if (!side) return fail(s, NOT_PLAYER);
  if (m.status !== "pendiente") return { state: s };
  const white = side === "w" ? m.white_ready_at ?? iso(now) : m.white_ready_at;
  const black = side === "b" ? m.black_ready_at ?? iso(now) : m.black_ready_at;
  const both = Boolean(white && black);
  return { state: patchMatch(s, matchId, { white_ready_at: white, black_ready_at: black, updated_at: iso(now), ...(both ? { status: "en_juego", turn_started_at: iso(now) } : {}) }) };
}

export function playMove(s: ChessDemo, matchId: string, userId: string, mv: { from: string; to: string; promotion?: string }, now: number, rnd: Rnd): DemoOut {
  const m = s.matches.find((x) => x.id === matchId);
  if (!m) return fail(s, "La partida no existe");
  const side = sideOf(m, userId);
  if (!side) return fail(s, NOT_PLAYER);
  if (m.status !== "en_juego" || !m.turn_started_at) return fail(s, "La partida no está en juego");
  const game = new Chess();
  for (const san of m.moves) game.move(san);
  if (game.turn() !== side) return fail(s, "No es tu turno");
  const left = (side === "w" ? m.white_ms : m.black_ms) - (now - Date.parse(m.turn_started_at));
  if (left <= 0) return finish(s, m, side === "w" ? "0-1" : "1-0", "tiempo", now, rnd, side === "w" ? { white_ms: 0 } : { black_ms: 0 });
  let san: string;
  try { san = game.move({ from: mv.from, to: mv.to, ...(mv.promotion ? { promotion: mv.promotion } : {}) }).san; } catch { return fail(s, "Jugada no permitida"); }
  const board: Partial<MatchRow> = { fen: game.fen(), moves: [...m.moves, san], ply: m.ply + 1, last_from: mv.from, last_to: mv.to, ...(side === "w" ? { white_ms: left } : { black_ms: left }) };
  if (game.isGameOver()) {
    const result: Result = game.isCheckmate() ? (side === "w" ? "1-0" : "0-1") : "1/2-1/2";
    const reason = game.isCheckmate() ? "mate" : game.isStalemate() ? "ahogado" : game.isThreefoldRepetition() ? "repeticion" : game.isInsufficientMaterial() ? "material" : "cincuenta";
    return finish(s, m, result, reason, now, rnd, board);
  }
  return { state: patchMatch(s, matchId, { ...board, turn_started_at: iso(now), draw_offer_by: null, updated_at: iso(now) }) };
}

export function resign(s: ChessDemo, matchId: string, userId: string, now: number, rnd: Rnd): DemoOut {
  const m = s.matches.find((x) => x.id === matchId);
  if (!m) return fail(s, "La partida no existe");
  const side = sideOf(m, userId);
  if (!side) return fail(s, NOT_PLAYER);
  if (m.status !== "en_juego") return fail(s, "La partida no está en juego");
  return finish(s, m, side === "w" ? "0-1" : "1-0", "abandono", now, rnd);
}

/** Ofrecer tablas, aceptar la oferta del rival o rechazarla / retirar la propia. */
export function drawAction(s: ChessDemo, matchId: string, userId: string, action: "offer" | "accept" | "decline", now: number, rnd: Rnd): DemoOut {
  const m = s.matches.find((x) => x.id === matchId);
  if (!m) return fail(s, "La partida no existe");
  if (!sideOf(m, userId)) return fail(s, NOT_PLAYER);
  if (m.status !== "en_juego") return fail(s, "La partida no está en juego");
  if (action === "accept") {
    if (!m.draw_offer_by || m.draw_offer_by === userId) return fail(s, "No hay una oferta de tablas del rival");
    return finish(s, m, "1/2-1/2", "acuerdo", now, rnd);
  }
  return { state: patchMatch(s, matchId, { draw_offer_by: action === "offer" ? userId : null, updated_at: iso(now) }) };
}

/** Cierra la partida si a alguien se le agotó el tiempo, o si el rival no se presentó tras la espera. */
export function claim(s: ChessDemo, matchId: string, userId: string, now: number, rnd: Rnd): DemoOut {
  const m = s.matches.find((x) => x.id === matchId);
  if (!m) return fail(s, "La partida no existe");
  const side = sideOf(m, userId);
  if (!side) return fail(s, NOT_PLAYER);
  if (m.status === "en_juego" && m.turn_started_at) {
    const whiteToMove = m.ply % 2 === 0;
    const left = (whiteToMove ? m.white_ms : m.black_ms) - (now - Date.parse(m.turn_started_at));
    if (left > 0) return fail(s, "Todavía queda tiempo en el reloj");
    return finish(s, m, whiteToMove ? "0-1" : "1-0", "tiempo", now, rnd, whiteToMove ? { white_ms: 0 } : { black_ms: 0 });
  }
  if (m.status === "pendiente") {
    const mine = side === "w" ? m.white_ready_at : m.black_ready_at;
    const theirs = side === "w" ? m.black_ready_at : m.white_ready_at;
    if (!mine || theirs) return fail(s, "El rival ya está presente");
    if (now - Date.parse(mine) < ABSENCE_MS) return fail(s, "Aún no se cumple el tiempo de espera");
    return finish(s, m, side === "w" ? "1-0" : "0-1", "ausencia", now, rnd);
  }
  return fail(s, "La partida ya terminó");
}

/** Campeonatos de muestra: dos con inscripciones abiertas y uno ya terminado. */
export function initialChessDemo(): ChessDemo {
  const base = Date.UTC(2026, 10, 20, 15);
  const rnd = seeded(7);
  let s: ChessDemo = { tournaments: [], entries: [], matches: [], names: Object.fromEntries(BOTS.map(([id, name]) => [id, name])), ratings: { [ME]: MY_RATING, ...Object.fromEntries(BOTS.map(([id, , rating]) => [id, rating])) } };
  const seed = (id: string, name: string, size: number, bots: string[], at: number) => {
    s = { ...s, tournaments: [...s.tournaments, { ...tournament(id, name, size, at), created_by: bots[0] ?? ME }], entries: [...s.entries, ...bots.slice(0, -1).map((b, i) => entry(id, b, at + i))] };
    const last = bots[bots.length - 1];
    if (last) s = joinTournament(s, id, last, at + 60000, rnd).state;
  };
  seed("copa-valiente", "Copa Liderazgo Valiente", 4, ["bot-1", "bot-3", "bot-5"], base);
  seed("relampago-frontera", "Torneo Relámpago Frontera", 8, ["bot-2", "bot-4", "bot-6", "bot-8", "bot-9", "bot-10"], base - 3600000);
  seed("semillero-2026", "Copa Semillero 2026", 8, ["bot-1", "bot-2", "bot-3", "bot-4", "bot-6", "bot-7", "bot-9", "bot-11"], base - 86400000 * 12);
  return s;
}
