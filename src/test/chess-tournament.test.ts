import { describe, expect, it } from "vitest";
import { clocksAt, groupMatches, groupsFor, knockoutWinner, nextStage, standings, type Result, type TMatch } from "@/lib/chess-tournament";

const eight = ["a", "b", "c", "d", "e", "f", "g", "h"];
const play = (matches: TMatch[], pick: (m: TMatch) => Result) => matches.map((m) => (m.result ? m : { ...m, result: pick(m) }));

describe("Campeonato de ajedrez", () => {
  it("con 4 inscritos hay un grupo y con 8 hay dos grupos de 4", () => {
    expect(groupsFor(["a", "b", "c", "d"])).toEqual({ A: ["a", "b", "c", "d"] });
    const g = groupsFor(eight);
    expect(g["A"]).toHaveLength(4);
    expect(g["B"]).toHaveLength(4);
  });

  it("en los clasificatorios todos juegan contra todos una vez, en tres fechas", () => {
    const ms = groupMatches(groupsFor(["a", "b", "c", "d"]));
    expect(ms).toHaveLength(6);
    const pairs = new Set(ms.map((m) => [m.white, m.black].sort().join("")));
    expect(pairs.size).toBe(6);
    for (const r of [1, 2, 3]) expect(new Set(ms.filter((m) => m.round === r).flatMap((m) => [m.white, m.black])).size).toBe(4);
  });

  it("la tabla da 1 punto por victoria y medio por tablas, y desempata por el resultado entre sí", () => {
    const ids = ["a", "b", "c", "d"];
    const ms: TMatch[] = [
      { phase: "grupos", grp: "A", round: 1, slot: 1, white: "a", black: "b", result: "0-1" },
      { phase: "grupos", grp: "A", round: 1, slot: 2, white: "c", black: "d", result: "1/2-1/2" },
      { phase: "grupos", grp: "A", round: 2, slot: 3, white: "a", black: "c", result: "1-0" },
    ];
    const rows = standings(ids, ms);
    expect(rows.map((r) => r.id)).toEqual(["b", "a", "c", "d"]);
    expect(rows.find((r) => r.id === "c")).toMatchObject({ played: 2, drawn: 1, lost: 1, points: 0.5 });
  });

  it("en eliminación directa, con tablas avanza quien jugó con negras", () => {
    expect(knockoutWinner({ white: "a", black: "b", result: "1-0" })).toBe("a");
    expect(knockoutWinner({ white: "a", black: "b", result: "1/2-1/2" })).toBe("b");
    expect(knockoutWinner({ white: "a", black: "b", result: null })).toBeNull();
  });

  it("con 4 jugadores, los dos primeros del grupo juegan la final y el ganador es campeón", () => {
    const groups = groupsFor(["a", "b", "c", "d"]);
    let ms = groupMatches(groups);
    expect(nextStage(groups, ms)).toMatchObject({ add: [], status: "grupos" });
    ms = play(ms, (m) => (m.white < m.black ? "1-0" : "0-1")); // gana siempre la letra menor
    const stage = nextStage(groups, ms);
    expect(stage.status).toBe("final");
    expect(stage.add).toEqual([{ phase: "final", grp: null, round: 1, slot: 1, white: "a", black: "b", result: null }]);
    const done = nextStage(groups, [...ms, { ...stage.add[0]!, result: "0-1" }]);
    expect(done).toMatchObject({ status: "terminado", champion: "b", add: [] });
  });

  it("con 8 jugadores hay semifinales cruzadas entre grupos y luego la final", () => {
    const groups = groupsFor(eight); // A: a c e g · B: b d f h
    let ms = play(groupMatches(groups), (m) => (m.white < m.black ? "1-0" : "0-1"));
    const semis = nextStage(groups, ms);
    expect(semis.status).toBe("semifinal");
    expect(semis.add.map((m) => [m.white, m.black])).toEqual([["a", "d"], ["b", "c"]]);
    ms = [...ms, ...semis.add];
    expect(nextStage(groups, ms)).toMatchObject({ add: [], status: "semifinal" });
    ms = play(ms, () => "1-0");
    const final = nextStage(groups, ms);
    expect(final.add.map((m) => [m.white, m.black])).toEqual([["a", "b"]]);
    expect(nextStage(groups, [...ms, ...final.add])).toMatchObject({ add: [], status: "final", champion: null });
  });

  it("el reloj solo corre para quien tiene el turno y nunca baja de cero", () => {
    const base = { white_ms: 60000, black_ms: 60000, turn_started_at: new Date(1000).toISOString(), status: "en_juego" };
    expect(clocksAt({ ...base, ply: 0 }, 11000)).toEqual({ white: 50000, black: 60000 });
    expect(clocksAt({ ...base, ply: 1 }, 11000)).toEqual({ white: 60000, black: 50000 });
    expect(clocksAt({ ...base, ply: 1 }, 999000)).toEqual({ white: 60000, black: 0 });
    expect(clocksAt({ ...base, ply: 0, status: "pendiente" }, 11000)).toEqual({ white: 60000, black: 60000 });
  });
});
