import { describe, expect, it } from "vitest";
import { Chess } from "chess.js";
import { botMove } from "@/lib/chess-ai";
import { ME, claim, createTournament, drawAction, initialChessDemo, joinTournament, playMove, readyUp, resign } from "@/lib/chess-demo";
import { ABSENCE_MS, CLOCK_MS } from "@/lib/chess-tournament";

const rnd = () => 0.5;
const t0 = Date.UTC(2026, 11, 6);

describe("Ajedrez en modo demostración", () => {
  it("los campeonatos de muestra traen dos con inscripciones abiertas y uno terminado con campeón", () => {
    const s = initialChessDemo();
    expect(s.tournaments.filter((t) => t.status === "inscripcion")).toHaveLength(2);
    const done = s.tournaments.find((t) => t.status === "terminado");
    expect(done?.champion_id).toBeTruthy();
    expect(s.matches.filter((m) => m.tournament_id === done?.id)).toHaveLength(12 + 2 + 1);
  });

  it("al completarse el cupo se sortean los grupos y se abren las partidas", () => {
    const s = joinTournament(initialChessDemo(), "copa-valiente", ME, t0, rnd).state;
    expect(s.tournaments.find((t) => t.id === "copa-valiente")?.status).toBe("grupos");
    const mine = s.matches.filter((m) => m.tournament_id === "copa-valiente" && (m.white_id === ME || m.black_id === ME));
    expect(mine).toHaveLength(3);
    expect(s.matches.filter((m) => m.tournament_id === "copa-valiente" && m.result)).toHaveLength(0);
    expect(joinTournament(s, "copa-valiente", ME, t0, rnd).error).toBe("Las inscripciones ya cerraron");
  });

  it("la partida empieza cuando los dos están listos y solo acepta jugadas legales del jugador en turno", () => {
    let s = joinTournament(initialChessDemo(), "copa-valiente", ME, t0, rnd).state;
    const m = s.matches.find((x) => x.white_id === ME)!;
    s = readyUp(s, m.id, ME, t0).state;
    expect(s.matches.find((x) => x.id === m.id)?.status).toBe("pendiente");
    s = readyUp(s, m.id, m.black_id, t0 + 1000).state;
    expect(s.matches.find((x) => x.id === m.id)?.status).toBe("en_juego");
    expect(playMove(s, m.id, m.black_id, { from: "e7", to: "e5" }, t0 + 2000, rnd).error).toBe("No es tu turno");
    expect(playMove(s, m.id, ME, { from: "e2", to: "e5" }, t0 + 2000, rnd).error).toBe("Jugada no permitida");
    s = playMove(s, m.id, ME, { from: "e2", to: "e4" }, t0 + 6000, rnd).state;
    const after = s.matches.find((x) => x.id === m.id)!;
    expect(after.moves).toEqual(["e4"]);
    expect(after.white_ms).toBe(CLOCK_MS - 5000);
    expect(after.black_ms).toBe(CLOCK_MS);
  });

  it("quien agota su reloj pierde, y rendirse da la victoria al rival y resuelve la fecha", () => {
    let s = joinTournament(initialChessDemo(), "copa-valiente", ME, t0, rnd).state;
    const m = s.matches.find((x) => x.white_id === ME)!;
    s = readyUp(readyUp(s, m.id, ME, t0).state, m.id, m.black_id, t0).state;
    expect(claim(s, m.id, ME, t0 + 1000, rnd).error).toBe("Todavía queda tiempo en el reloj");
    const timeout = claim(s, m.id, m.black_id, t0 + CLOCK_MS + 1, rnd).state.matches.find((x) => x.id === m.id)!;
    expect(timeout).toMatchObject({ status: "terminada", result: "0-1", reason: "tiempo" });
    const resigned = resign(s, m.id, ME, t0 + 5000, rnd).state;
    expect(resigned.matches.find((x) => x.id === m.id)).toMatchObject({ result: "0-1", reason: "abandono" });
    // La otra partida de la misma fecha (entre rivales) ya tiene resultado; las demás fechas no.
    const others = resigned.matches.filter((x) => x.tournament_id === "copa-valiente" && x.white_id !== ME && x.black_id !== ME);
    expect(others.filter((x) => x.result).map((x) => x.round)).toEqual([m.round]);
  });

  it("si el rival no se presenta se puede reclamar la victoria tras la espera, y las tablas exigen oferta del rival", () => {
    let s = joinTournament(initialChessDemo(), "copa-valiente", ME, t0, rnd).state;
    const m = s.matches.find((x) => x.white_id === ME)!;
    s = readyUp(s, m.id, ME, t0).state;
    expect(claim(s, m.id, ME, t0 + ABSENCE_MS - 1, rnd).error).toBe("Aún no se cumple el tiempo de espera");
    expect(claim(s, m.id, ME, t0 + ABSENCE_MS, rnd).state.matches.find((x) => x.id === m.id)).toMatchObject({ result: "1-0", reason: "ausencia" });
    s = readyUp(s, m.id, m.black_id, t0).state;
    expect(drawAction(s, m.id, ME, "accept", t0, rnd).error).toBe("No hay una oferta de tablas del rival");
    s = drawAction(s, m.id, ME, "offer", t0, rnd).state;
    expect(drawAction(s, m.id, m.black_id, "accept", t0, rnd).state.matches.find((x) => x.id === m.id)).toMatchObject({ result: "1/2-1/2", reason: "acuerdo" });
  });

  it("ganando todo, el participante llega a la final y sale campeón", () => {
    let s = createTournament(initialChessDemo(), "Copa de prueba", 4, t0);
    const id = s.id!;
    let state = s.state;
    for (const bot of ["bot-1", "bot-2", "bot-3"]) state = joinTournament(state, id, bot, t0, rnd).state;
    for (let guard = 0; guard < 6; guard++) {
      const next = state.matches.find((m) => m.tournament_id === id && !m.result && (m.white_id === ME || m.black_id === ME));
      if (!next) break;
      const rival = next.white_id === ME ? next.black_id : next.white_id;
      state = readyUp(readyUp(state, next.id, ME, t0).state, next.id, rival, t0).state;
      state = resign(state, next.id, rival, t0 + 1000, rnd).state;
    }
    expect(state.tournaments.find((t) => t.id === id)).toMatchObject({ status: "terminado", champion_id: ME });
    expect(state.matches.filter((m) => m.tournament_id === id && m.phase === "final")).toHaveLength(1);
  });

  it("el rival simulado da mate en una y captura una dama colgada", () => {
    const mate = botMove("6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1", 2, () => 0.99);
    expect(mate).toMatchObject({ from: "a1", to: "a8" });
    const hanging = botMove("rnb1kbnr/pppp1ppp/8/4p1q1/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 0 1", 2, () => 0.99);
    const game = new Chess("rnb1kbnr/pppp1ppp/8/4p1q1/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 0 1");
    expect(game.move(hanging!).captured).toBe("q");
  });
});
