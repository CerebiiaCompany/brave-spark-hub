// Campeonato de ajedrez: reglas puras (grupos, clasificación, llaves y final). Sin acceso a datos.
export type Phase = "grupos" | "semifinal" | "final";
export type Result = "1-0" | "0-1" | "1/2-1/2";
export type TournamentStatus = "inscripcion" | "grupos" | "semifinal" | "final" | "terminado";
export type TMatch = { phase: Phase; grp: string | null; round: number; slot: number; white: string; black: string; result: Result | null };
export type StandingRow = { id: string; played: number; won: number; drawn: number; lost: number; points: number };

/** Tiempo por jugador en cada partida. */
export const CLOCK_MS = 10 * 60 * 1000;
/** Espera antes de poder reclamar la partida si el rival no se presenta. */
export const ABSENCE_MS = 3 * 60 * 1000;
export const SIZES = [4, 8] as const;
/** Clasifican los dos primeros de cada grupo. */
export const QUALIFY = 2;

/** Reparte a los inscritos (ya sorteados) en grupos de 4: uno solo con 4 jugadores, dos con 8. */
export function groupsFor(ids: string[]): Record<string, string[]> {
  if (ids.length <= 4) return { A: [...ids] };
  const groups: Record<string, string[]> = { A: [], B: [] };
  ids.forEach((id, i) => { (i % 2 === 0 ? groups["A"] : groups["B"])?.push(id); });
  return groups;
}

/** Todos contra todos en un grupo de 4: tres fechas de dos partidas. */
export function groupMatches(groups: Record<string, string[]>): TMatch[] {
  const out: TMatch[] = [];
  let slot = 1;
  for (const [grp, ids] of Object.entries(groups)) {
    const [a, b, c, d] = ids;
    if (!a || !b || !c || !d) continue;
    const rounds: [string, string][][] = [[[a, d], [b, c]], [[c, a], [d, b]], [[a, b], [c, d]]];
    rounds.forEach((pairs, r) => pairs.forEach(([white, black]) => out.push({ phase: "grupos", grp, round: r + 1, slot: slot++, white, black, result: null })));
  }
  return out;
}

const pointsOf = (m: TMatch, id: string): number => (m.result === "1/2-1/2" ? 0.5 : (m.result === "1-0" && m.white === id) || (m.result === "0-1" && m.black === id) ? 1 : 0);

/** Tabla de un grupo. Desempate: puntos, victorias, resultado entre los empatados y orden del sorteo. */
export function standings(ids: string[], matches: TMatch[]): StandingRow[] {
  const played = matches.filter((m) => m.phase === "grupos" && m.result && ids.includes(m.white) && ids.includes(m.black));
  const rows = ids.map((id) => {
    const mine = played.filter((m) => m.white === id || m.black === id);
    const pts = mine.map((m) => pointsOf(m, id));
    return { id, played: mine.length, won: pts.filter((p) => p === 1).length, drawn: pts.filter((p) => p === 0.5).length, lost: pts.filter((p) => p === 0).length, points: pts.reduce((x, y) => x + y, 0) };
  });
  const direct = (x: string, y: string) => { const m = played.find((g) => (g.white === x && g.black === y) || (g.white === y && g.black === x)); return m ? pointsOf(m, x) - pointsOf(m, y) : 0; };
  return rows.sort((x, y) => y.points - x.points || y.won - x.won || direct(y.id, x.id) || ids.indexOf(x.id) - ids.indexOf(y.id));
}

/** En eliminación directa no hay empate: con tablas avanza quien jugó con negras. */
export function knockoutWinner(m: Pick<TMatch, "white" | "black" | "result">): string | null {
  if (!m.result) return null;
  return m.result === "1-0" ? m.white : m.black;
}

/** Qué sigue en el campeonato según los resultados: partidas nuevas, fase y campeón. */
export function nextStage(groups: Record<string, string[]>, matches: TMatch[]): { add: TMatch[]; status: TournamentStatus; champion: string | null } {
  const of = (phase: Phase) => matches.filter((m) => m.phase === phase).sort((x, y) => x.slot - y.slot);
  const group = of("grupos"); const semis = of("semifinal"); const final = of("final")[0];
  if (final) return { add: [], status: final.result ? "terminado" : "final", champion: knockoutWinner(final) };
  if (group.length === 0 || group.some((m) => !m.result)) return { add: [], status: "grupos", champion: null };
  const top = (grp: string, place: number) => standings(groups[grp] ?? [], matches)[place]?.id;
  const names = Object.keys(groups);
  if (names.length === 1) {
    const first = top("A", 0); const second = top("A", 1);
    if (!first || !second) return { add: [], status: "grupos", champion: null };
    return { add: [{ phase: "final", grp: null, round: 1, slot: 1, white: first, black: second, result: null }], status: "final", champion: null };
  }
  if (semis.length === 0) {
    const a1 = top("A", 0); const a2 = top("A", 1); const b1 = top("B", 0); const b2 = top("B", 1);
    if (!a1 || !a2 || !b1 || !b2) return { add: [], status: "grupos", champion: null };
    return { add: [
      { phase: "semifinal", grp: null, round: 1, slot: 1, white: a1, black: b2, result: null },
      { phase: "semifinal", grp: null, round: 1, slot: 2, white: b1, black: a2, result: null },
    ], status: "semifinal", champion: null };
  }
  const [s1, s2] = semis;
  const w1 = s1 ? knockoutWinner(s1) : null; const w2 = s2 ? knockoutWinner(s2) : null;
  if (!w1 || !w2) return { add: [], status: "semifinal", champion: null };
  return { add: [{ phase: "final", grp: null, round: 1, slot: 1, white: w1, black: w2, result: null }], status: "final", champion: null };
}

/** Tiempo que le queda a cada jugador ahora mismo (el reloj corre para quien tiene el turno). */
export function clocksAt(m: { white_ms: number; black_ms: number; turn_started_at: string | null; status: string; ply: number }, now: number) {
  const running = m.status === "en_juego" && m.turn_started_at ? Math.max(0, now - Date.parse(m.turn_started_at)) : 0;
  const whiteToMove = m.ply % 2 === 0;
  return { white: Math.max(0, m.white_ms - (whiteToMove ? running : 0)), black: Math.max(0, m.black_ms - (whiteToMove ? 0 : running)) };
}

export const formatClock = (ms: number) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
export const PHASE_LABEL: Record<Phase, string> = { grupos: "Clasificatorios", semifinal: "Semifinal", final: "Final" };
export const REASON_LABEL: Record<string, string> = {
  mate: "jaque mate", tiempo: "tiempo agotado", abandono: "abandono", ausencia: "ausencia del rival", acuerdo: "tablas por acuerdo",
  ahogado: "rey ahogado", repeticion: "triple repetición", material: "material insuficiente", cincuenta: "regla de los 50 movimientos",
};
