// Campeonato de ajedrez: partida contra un rival simulado (sala de espera, tablero, relojes, tablas, rendición y resultado).
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { ClientOnly } from "@tanstack/react-router";
import { Chess } from "chess.js";
import { ArrowLeft, Clock, Eye, Flag, Handshake, Trophy } from "lucide-react";
import { Chip, GhostBtn, Panel, PrimaryBtn } from "@/components/ui-kit";
import { useApp } from "@/lib/app-store";
import { advantage, botMove, levelFor } from "@/lib/chess-ai";
import type { MatchRow } from "@/lib/chess-data";
import { MY_RATING, claim, drawAction, playMove, readyUp, resign, type ChessDemo, type DemoOut } from "@/lib/chess-demo";
import { useChessDemo } from "@/lib/chess-demo-hooks";
import { ABSENCE_MS, PHASE_LABEL, REASON_LABEL, clocksAt, formatClock, type Phase } from "@/lib/chess-tournament";
import { initials } from "@/lib/progress";
import type { BoardMove } from "@/components/chess/chess-board";

const ChessBoard = lazy(() => import("@/components/chess/chess-board"));
const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const GLYPH: Record<string, string> = { p: "♟", n: "♞", b: "♝", r: "♜", q: "♛" };
/** XP por resultado según la fase (se entrega una vez por partida). */
const XP_WIN: Record<Phase, number> = { grupos: 40, semifinal: 80, final: 150 };
const XP_DRAW = 15;

/** Piezas que ha capturado cada bando y ventaja de material de las blancas. */
function material(fen: string) {
  const count: Record<string, number> = {};
  for (const ch of fen.split(" ")[0] ?? "") if (/[a-z]/i.test(ch)) count[ch] = (count[ch] ?? 0) + 1;
  const start: Record<string, number> = { p: 8, n: 2, b: 2, r: 2, q: 1 };
  const lost = (white: boolean) => Object.entries(start).flatMap(([k, n]) => Array.from({ length: Math.max(0, n - (count[white ? k.toUpperCase() : k] ?? 0)) }, () => k));
  const total = (white: boolean) => Object.keys(start).reduce((sum, k) => sum + (count[white ? k.toUpperCase() : k] ?? 0) * (VALUE[k] ?? 0), 0);
  return { byWhite: lost(false), byBlack: lost(true), diff: total(true) - total(false) };
}

function PlayerBar({ name, white, ms, active, low, captured, lead, you }: { name: string; white: boolean; ms: number; active: boolean; low: boolean; captured: string[]; lead: number; you: boolean }) {
  return (
    <div className={`grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border p-2.5 transition sm:p-3 ${active ? "border-primary bg-accent/60 shadow-soft" : "bg-card"}`} data-testid={white ? "bar-white" : "bar-black"}>
      <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full text-xs font-bold ${white ? "border-2 border-navy bg-white text-navy" : "bg-navy text-navy-foreground"}`} aria-hidden="true">{initials(name)}</span>
      <span className="min-w-0">
        <span className="block truncate text-sm font-bold">{name}{you ? " (tú)" : ""}</span>
        <span className="flex min-h-5 flex-wrap items-center gap-x-1 text-xs text-muted-foreground"><span>{white ? "Blancas" : "Negras"}</span>{captured.length > 0 && <span className="tracking-tighter" aria-label={`Capturó ${captured.length} piezas`}>· {captured.map((k) => GLYPH[k]).join("")}</span>}{lead > 0 && <span className="font-semibold text-foreground">+{lead}</span>}</span>
      </span>
      <span className={`flex items-center gap-1.5 rounded-xl px-3 py-2 font-mono text-lg font-bold tabular-nums sm:text-xl ${active ? (low ? "bg-coral text-white" : "bg-navy text-navy-foreground") : "bg-secondary text-foreground"}`} aria-label={`Reloj de ${white ? "blancas" : "negras"}`}><Clock className="h-4 w-4" />{formatClock(ms)}</span>
    </div>
  );
}

function resultText(m: MatchRow, names: Record<string, string>) {
  const reason = m.reason ? REASON_LABEL[m.reason] ?? m.reason : "";
  if (m.result === "1/2-1/2") return `Tablas${reason ? ` por ${reason.replace("tablas por ", "")}` : ""}${m.phase !== "grupos" ? ` · avanza ${names[m.black_id] ?? "negras"} (negras)` : ""}`;
  const winner = m.result === "1-0" ? m.white_id : m.black_id;
  return `Ganó ${names[winner] ?? "Jugador"}${reason ? ` por ${reason}` : ""}`;
}

export function ChessMatch({ id, onBack }: { id: string; onBack: (tournamentId?: string) => void }) {
  const demo = useChessDemo();
  const user = demo.user;
  const app = useApp();
  const run = demo.run;
  const [now, setNow] = useState(() => Date.now());
  const [confirmResign, setConfirmResign] = useState(false);
  const claimed = useRef<string>("");
  const seenStatus = useRef<string | null>(null);
  const m = demo.state.matches.find((x) => x.id === id);
  const names = demo.names;
  const tournamentName = demo.state.tournaments.find((t) => t.id === m?.tournament_id)?.name ?? "Campeonato";
  const busy = false;

  useEffect(() => {
    if (!m || m.status === "terminada") return;
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, [m?.status, m?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const side = m && user ? (m.white_id === user.id ? "w" : m.black_id === user.id ? "b" : null) : null;
  const clocks = m ? clocksAt(m, now) : { white: 0, black: 0 };
  const send = (fn: (s: ChessDemo, now: number) => DemoOut, okText?: string) => {
    const res = run(fn);
    if (res.error) toast.error(res.error); else if (okText) toast.success(okText);
  };
  const rival = m && side ? (side === "w" ? m.black_id : m.white_id) : null;
  const rivalLevel = levelFor(rival ? demo.state.ratings[rival] ?? MY_RATING : MY_RATING);
  const myReadyAt = m && side ? (side === "w" ? m.white_ready_at : m.black_ready_at) : null;

  // Tiempo agotado: se cierra la partida en cuanto un reloj llega a cero.
  useEffect(() => {
    if (!m || !side || m.status !== "en_juego") return;
    const key = `${m.id}-${m.ply}`;
    if ((clocks.white <= 0 || clocks.black <= 0) && claimed.current !== key) {
      claimed.current = key;
      run((s, at) => claim(s, m.id, user.id, at, Math.random));
    }
  });

  // Rival simulado: se presenta poco después que el jugador…
  useEffect(() => {
    if (!m || !rival || m.status !== "pendiente" || !myReadyAt) return;
    const timer = setTimeout(() => { run((s, at) => readyUp(s, m.id, rival, at)); }, 1200);
    return () => clearTimeout(timer);
  }, [m?.id, m?.status, myReadyAt, rival, run]); // eslint-disable-line react-hooks/exhaustive-deps

  // …piensa y mueve cuando es su turno…
  const rivalToMove = Boolean(m && rival && m.status === "en_juego" && (m.ply % 2 === 0 ? "w" : "b") !== side);
  useEffect(() => {
    if (!m || !rival || !rivalToMove) return;
    const timer = setTimeout(() => {
      const move = botMove(m.fen, rivalLevel);
      if (move) run((s, at) => playMove(s, m.id, rival, move, at, Math.random));
    }, 600 + Math.random() * 1000);
    return () => clearTimeout(timer);
  }, [m?.id, m?.ply, rivalToMove, rival, rivalLevel, run]); // eslint-disable-line react-hooks/exhaustive-deps

  // …y responde a una oferta de tablas: acepta si va peor, o si la partida está igualada y avanzada.
  const offered = Boolean(m && m.status === "en_juego" && m.draw_offer_by === user.id);
  useEffect(() => {
    if (!m || !rival || !offered) return;
    const timer = setTimeout(() => {
      const mine = advantage(m.fen) * ((m.ply % 2 === 0 ? "w" : "b") === side ? 1 : -1);
      const accept = mine >= 1.5 || (m.ply >= 60 && Math.abs(mine) < 0.5);
      const res = run((s, at) => (s.matches.find((x) => x.id === m.id)?.draw_offer_by === user.id ? drawAction(s, m.id, rival, accept ? "accept" : "decline", at, Math.random) : { state: s }));
      if (!res.error && !accept) toast(`${names[rival] ?? "Tu rival"} rechazó las tablas`);
    }, 1400);
    return () => clearTimeout(timer);
  }, [m?.id, offered, rival]); // eslint-disable-line react-hooks/exhaustive-deps

  // XP y aviso cuando la partida termina mientras el jugador la está viendo.
  useEffect(() => {
    if (!m || !user) return;
    const before = seenStatus.current;
    seenStatus.current = m.status;
    if (before === null || before === "terminada" || m.status !== "terminada" || !side) return;
    const won = (m.result === "1-0" && side === "w") || (m.result === "0-1" && side === "b");
    const rival = names[side === "w" ? m.black_id : m.white_id] ?? "tu rival";
    if (won) app.gain(XP_WIN[m.phase as Phase] ?? 40, `Ajedrez: victoria ante ${rival} (${PHASE_LABEL[m.phase as Phase]})`);
    else if (m.result === "1/2-1/2") app.gain(XP_DRAW, `Ajedrez: tablas con ${rival}`);
    else app.note(`Ajedrez: derrota ante ${rival}`);
  }, [m?.status]); // eslint-disable-line react-hooks/exhaustive-deps

  const info = useMemo(() => {
    const game = new Chess(m?.fen ?? START);
    return { check: game.isCheck(), mat: material(m?.fen ?? START) };
  }, [m?.fen]);

  const back = <GhostBtn onClick={() => onBack(m?.tournament_id)}><ArrowLeft className="h-4 w-4" />Volver al campeonato</GhostBtn>;
  if (!m) return <div>{back}<Panel className="mt-4"><p className="text-sm">Esta partida no existe.</p></Panel></div>;

  const whiteToMove = m.ply % 2 === 0;
  const playing = m.status === "en_juego";
  const myTurn = playing && side === (whiteToMove ? "w" : "b");
  const orientation = side === "b" ? "black" : "white";
  const bar = (white: boolean) => (
    <PlayerBar name={names[white ? m.white_id : m.black_id] ?? "Jugador"} white={white} ms={white ? clocks.white : clocks.black} active={playing && whiteToMove === white}
      low={(white ? clocks.white : clocks.black) < 30000} captured={white ? info.mat.byWhite : info.mat.byBlack} lead={white ? Math.max(0, info.mat.diff) : Math.max(0, -info.mat.diff)} you={side === (white ? "w" : "b")} />
  );
  const myReady = side === "w" ? m.white_ready_at : side === "b" ? m.black_ready_at : null;
  const rivalReady = side === "w" ? m.black_ready_at : side === "b" ? m.white_ready_at : null;
  const waitLeft = myReady ? Math.max(0, ABSENCE_MS - (now - Date.parse(myReady))) : ABSENCE_MS;
  const offerFromRival = Boolean(m.draw_offer_by && m.draw_offer_by !== user.id);
  const myOffer = m.draw_offer_by === user.id;
  const pairs: [string, string | undefined][] = [];
  for (let i = 0; i < m.moves.length; i += 2) pairs.push([m.moves[i] ?? "", m.moves[i + 1]]);
  const onMove = (move: BoardMove) => send((s, at) => playMove(s, m.id, user.id, move, at, Math.random));

  return (
    <div>
      {back}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Chip>{PHASE_LABEL[m.phase as Phase]}{m.phase === "grupos" ? ` · Grupo ${m.grp} · Fecha ${m.round}` : ""}</Chip>
        {!side && <Chip tone="violet"><Eye className="mr-1 h-3.5 w-3.5" />Espectador</Chip>}
        {playing && <Chip tone="coral">En juego</Chip>}
      </div>
      <h1 className="mt-2 break-words text-xl font-bold sm:text-2xl">{names[m.white_id] ?? "Jugador"} vs. {names[m.black_id] ?? "Jugador"}</h1>
      <p className="text-sm text-muted-foreground">{tournamentName}</p>

      <div className="mt-4 grid gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-3">
          {bar(orientation === "black")}
          <ClientOnly fallback={<div className="mx-auto aspect-square w-full max-w-xl rounded-2xl bg-navy" />}>
            <Suspense fallback={<div className="mx-auto aspect-square w-full max-w-xl animate-pulse rounded-2xl bg-navy" />}>
              <ChessBoard fen={m.fen} orientation={orientation} side={myTurn ? side : null} lastMove={m.last_from && m.last_to ? { from: m.last_from, to: m.last_to } : null} onMove={onMove} />
            </Suspense>
          </ClientOnly>
          {bar(orientation !== "black")}
        </div>

        <div className="min-w-0 space-y-4">
          <Panel>
            {m.status === "pendiente" && (side ? (
              <div>
                <h2 className="text-lg font-bold">Sala de espera</h2>
                {!myReady ? (
                  <><p className="mt-1 text-sm text-muted-foreground">La partida y los relojes empiezan cuando los dos jugadores estén listos. Juegas con {side === "w" ? "blancas" : "negras"}.</p>
                    <PrimaryBtn className="mt-4 w-full" disabled={busy} onClick={() => send((s, at) => readyUp(s, m.id, user.id, at))}>Estoy listo para jugar</PrimaryBtn></>
                ) : (
                  <><p className="mt-1 text-sm" role="status">✓ Estás listo. {rivalReady ? "Empezando…" : "Esperando a tu rival…"}</p>
                    {!rivalReady && (waitLeft > 0
                      ? <p className="mt-2 text-xs text-muted-foreground">Si no se presenta, podrás reclamar la victoria en {formatClock(waitLeft)}.</p>
                      : <PrimaryBtn className="mt-3 w-full" disabled={busy} onClick={() => send((s, at) => claim(s, m.id, user.id, at, Math.random), "Ganaste por ausencia del rival")}>Reclamar victoria por ausencia</PrimaryBtn>)}</>
                )}
              </div>
            ) : <div><h2 className="text-lg font-bold">Partida por empezar</h2><p className="mt-1 text-sm text-muted-foreground">Empieza cuando los dos jugadores se presenten.</p></div>)}

            {playing && (
              <div>
                <h2 className="text-lg font-bold" role="status">{side ? (myTurn ? "Es tu turno" : "Turno de tu rival") : `Juegan las ${whiteToMove ? "blancas" : "negras"}`}{info.check ? " · ¡Jaque!" : ""}</h2>
                <p className="mt-1 text-sm text-muted-foreground">{side ? (myTurn ? "Arrastra una pieza o tócala y luego toca la casilla de destino." : "Tu reloj está detenido mientras piensa.") : "Estás viendo la partida."}</p>
                {side && (
                  <div className="mt-4 space-y-2">
                    {offerFromRival && (
                      <div className="rounded-xl bg-accent p-3" role="alert">
                        <p className="text-sm font-semibold">Tu rival te ofrece tablas</p>
                        <div className="mt-2 grid grid-cols-2 gap-2"><PrimaryBtn disabled={busy} onClick={() => send((s, at) => drawAction(s, m.id, user.id, "accept", at, Math.random))}>Aceptar</PrimaryBtn><GhostBtn disabled={busy} onClick={() => send((s, at) => drawAction(s, m.id, user.id, "decline", at, Math.random))}>Rechazar</GhostBtn></div>
                      </div>
                    )}
                    {!offerFromRival && <GhostBtn className="w-full" disabled={busy} onClick={() => send((s, at) => drawAction(s, m.id, user.id, myOffer ? "decline" : "offer", at, Math.random), myOffer ? "Retiraste la oferta" : "Oferta de tablas enviada")}><Handshake className="h-4 w-4" />{myOffer ? "Retirar oferta de tablas" : "Ofrecer tablas"}</GhostBtn>}
                    {confirmResign
                      ? <div className="rounded-xl bg-coral/10 p-3"><p className="text-sm font-semibold">¿Seguro que quieres rendirte?</p><div className="mt-2 grid grid-cols-2 gap-2"><GhostBtn disabled={busy} onClick={() => { setConfirmResign(false); send((s, at) => resign(s, m.id, user.id, at, Math.random)); }}>Sí, rendirme</GhostBtn><GhostBtn onClick={() => setConfirmResign(false)}>Seguir jugando</GhostBtn></div></div>
                      : <GhostBtn className="w-full" onClick={() => setConfirmResign(true)}><Flag className="h-4 w-4" />Rendirme</GhostBtn>}
                  </div>
                )}
              </div>
            )}

            {m.status === "terminada" && (
              <div className="text-center" role="status">
                <Trophy className="mx-auto h-10 w-10 text-primary" />
                <p className="mt-2 text-xs font-semibold uppercase tracking-widest text-muted-foreground">Partida terminada</p>
                <h2 className="mt-1 text-lg font-bold">{resultText(m, names)}</h2>
                <PrimaryBtn className="mt-4 w-full" onClick={() => onBack(m.tournament_id)}>Volver al campeonato</PrimaryBtn>
              </div>
            )}
          </Panel>

          <Panel>
            <h2 className="font-bold">Jugadas</h2>
            {pairs.length === 0
              ? <p className="mt-2 text-sm text-muted-foreground">{m.status === "terminada" && !side ? "Partida entre rivales simulados: en la demostración no se guardan sus jugadas." : "Aún no hay jugadas."}</p>
              : <ol className="mt-3 grid max-h-64 grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)] gap-x-3 gap-y-1 overflow-y-auto pr-1 font-mono text-sm" aria-label="Lista de jugadas">
                  {pairs.map(([w, b], i) => <li key={i} className="contents"><span className="text-muted-foreground">{i + 1}.</span><span className={i === pairs.length - 1 && !b ? "font-bold text-primary" : ""}>{w}</span><span className={i === pairs.length - 1 && b ? "font-bold text-primary" : ""}>{b ?? ""}</span></li>)}
                </ol>}
          </Panel>
        </div>
      </div>
    </div>
  );
}
