// Rival simulado de ajedrez: búsqueda corta (material y control del centro) con tres niveles de dificultad.
import { Chess, type Move } from "chess.js";

const VALUE: Record<string, number> = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
const MATE = 100000;

/** Evaluación en centipeones desde el punto de vista de quien mueve. */
function evaluate(game: Chess): number {
  let score = 0;
  for (const row of game.board()) for (const piece of row) {
    if (!piece) continue;
    const file = piece.square.charCodeAt(0) - 97; const rank = Number(piece.square[1]) - 1;
    const center = 3.5 - Math.max(Math.abs(file - 3.5), Math.abs(rank - 3.5)); // 0 (borde) a 3 (centro)
    const advance = piece.color === "w" ? rank : 7 - rank;
    const bonus = piece.type === "p" ? advance * 6 + center * 6 : piece.type === "n" || piece.type === "b" ? center * 10 : piece.type === "k" ? -center * 8 : center * 2;
    score += (piece.color === "w" ? 1 : -1) * ((VALUE[piece.type] ?? 0) + bonus);
  }
  return game.turn() === "w" ? score : -score;
}

const order = (moves: Move[]) => moves.sort((a, b) => (VALUE[b.captured ?? ""] ?? 0) + (b.promotion ? 800 : 0) - (VALUE[a.captured ?? ""] ?? 0) - (a.promotion ? 800 : 0));

function search(game: Chess, depth: number, alpha: number, beta: number, deadline: number): number {
  if (game.isCheckmate()) return -MATE - depth;
  if (game.isDraw() || game.isStalemate()) return 0;
  if (depth === 0) return evaluate(game);
  if (Date.now() > deadline) throw new Error("tiempo");
  let best = -Infinity;
  for (const move of order(game.moves({ verbose: true }))) {
    game.move(move);
    const score = -search(game, depth - 1, -beta, -alpha, deadline);
    game.undo();
    if (score > best) best = score;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
  }
  return best;
}

/** Jugadas ordenadas de mejor a peor a la profundidad dada. */
function rank(game: Chess, depth: number, deadline: number) {
  return order(game.moves({ verbose: true })).map((move) => {
    game.move(move);
    let score: number;
    try { score = -search(game, depth - 1, -Infinity, Infinity, deadline); } finally { game.undo(); }
    return { move, score };
  }).sort((a, b) => b.score - a.score);
}

export type BotLevel = 1 | 2 | 3;
/** Nivel del rival según su puntaje: 1 básico (se equivoca seguido), 2 intermedio, 3 avanzado. */
export const levelFor = (rating: number): BotLevel => (rating < 1150 ? 1 : rating < 1350 ? 2 : 3);

/** Jugada del rival simulado. `rnd` permite pruebas deterministas; `budgetMs` limita el tiempo de cálculo. */
export function botMove(fen: string, level: BotLevel, rnd: () => number = Math.random, budgetMs = 1200): { from: string; to: string; promotion?: "q" } | null {
  const game = new Chess(fen);
  if (game.isGameOver()) return null;
  const deadline = Date.now() + budgetMs;
  let ranked = rank(game, 1, Infinity);
  for (let depth = 2; depth <= level; depth++) {
    try { ranked = rank(game, depth, deadline); } catch { break; }
  }
  // Los niveles bajos a veces eligen una jugada peor, salvo que tengan mate a la vista.
  const slip = level === 1 ? 0.35 : level === 2 ? 0.12 : 0;
  const top = ranked[0];
  if (!top) return null;
  const pick = top.score < MATE && rnd() < slip ? ranked[Math.min(ranked.length - 1, 1 + Math.floor(rnd() * 3))] ?? top : top;
  return { from: pick.move.from, to: pick.move.to, ...(pick.move.promotion ? { promotion: "q" as const } : {}) };
}

/** Ventaja de quien mueve, en peones (para decidir si el rival acepta tablas). */
export function advantage(fen: string): number {
  return evaluate(new Chess(fen)) / 100;
}
