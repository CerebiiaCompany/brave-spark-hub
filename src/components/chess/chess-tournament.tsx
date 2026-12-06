// Campeonato de ajedrez: pantalla de un campeonato (inscripción, mis partidas, clasificatorios, llaves y reglas).
import { useEffect } from "react";
import { toast } from "sonner";
import { ArrowLeft, ArrowRight, Check, Eye, Radio, Swords, Trophy, UserPlus } from "lucide-react";
import { Chip, GhostBtn, Panel, PrimaryBtn } from "@/components/ui-kit";
import type { MatchLite, Names, TournamentData } from "@/lib/chess-data";
import { ME, joinTournament, leaveTournament, nextBot, type DemoOut } from "@/lib/chess-demo";
import { useChessDemo } from "@/lib/chess-demo-hooks";
import { ABSENCE_MS, CLOCK_MS, PHASE_LABEL, QUALIFY, REASON_LABEL, knockoutWinner, standings, type Phase, type Result, type TMatch } from "@/lib/chess-tournament";
import { initials } from "@/lib/progress";
import { STATUS_CHIP } from "@/components/chess/chess-lobby";

const TABS = [["resumen", "Resumen"], ["grupos", "Clasificatorios"], ["llaves", "Llaves"], ["reglas", "Reglas"]] as const;
const toT = (m: MatchLite): TMatch => ({ phase: m.phase as Phase, grp: m.grp, round: m.round, slot: m.slot, white: m.white_id, black: m.black_id, result: m.result as Result | null });
const scoreText = (m: MatchLite) => (m.result === "1/2-1/2" ? "½ – ½" : m.result === "1-0" ? "1 – 0" : m.result === "0-1" ? "0 – 1" : m.status === "en_juego" ? "En juego" : "Pendiente");

function Avatar({ name, tone = "navy" }: { name: string; tone?: "navy" | "light" }) {
  return <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-xs font-bold ${tone === "navy" ? "bg-navy text-navy-foreground" : "border bg-background text-foreground"}`} aria-hidden="true">{initials(name)}</span>;
}

function Stepper({ status, size }: { status: string; size: number }) {
  const steps = ["inscripcion", "grupos", ...(size === 8 ? ["semifinal"] : []), "final", "terminado"];
  const labels: Record<string, string> = { inscripcion: "Inscripción", grupos: "Clasificatorios", semifinal: "Semifinales", final: "Final", terminado: "Campeón" };
  const at = steps.indexOf(status);
  return (
    <ol className="mt-4 grid gap-1.5" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }} aria-label="Fases del campeonato">
      {steps.map((s, i) => (
        <li key={s} aria-current={i === at ? "step" : undefined} className={`min-w-0 rounded-xl border px-1.5 py-2 text-center text-[11px] font-semibold sm:text-sm ${i === at ? "border-primary bg-primary text-primary-foreground" : i < at ? "bg-accent text-accent-foreground" : "bg-secondary text-muted-foreground"}`}>
          <span className="block truncate">{i < at ? "✓ " : ""}{labels[s]}</span>
        </li>
      ))}
    </ol>
  );
}

function MatchLine({ m, names, me, onOpen }: { m: MatchLite; names: Names; me: string; onOpen: (id: string) => void }) {
  const mine = m.white_id === me || m.black_id === me;
  const win = m.result === "1-0" ? m.white_id : m.result === "0-1" ? m.black_id : null;
  const cell = (id: string) => <span className={`min-w-0 truncate ${win === id ? "font-bold" : ""} ${id === me ? "text-primary" : ""}`}>{names[id] ?? "Jugador"}</span>;
  return (
    <li className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border p-3 text-sm ${mine ? "border-primary/40 bg-accent/40" : ""}`}>
      <span className="min-w-0">
        <span className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2"><span className="h-3 w-3 rounded-full border border-navy bg-white" aria-label="Blancas" />{cell(m.white_id)}</span>
        <span className="mt-1 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2"><span className="h-3 w-3 rounded-full bg-navy" aria-label="Negras" />{cell(m.black_id)}</span>
      </span>
      <span className="grid justify-items-end gap-1">
        <span className={`text-xs font-bold ${m.status === "en_juego" ? "text-coral" : "text-muted-foreground"}`}>{scoreText(m)}</span>
        <button type="button" onClick={() => onOpen(m.id)} className="min-h-9 rounded-lg px-2 text-xs font-semibold text-primary hover:bg-accent" aria-label={`${mine && m.status !== "terminada" ? "Jugar" : "Ver"} partida ${names[m.white_id] ?? ""} contra ${names[m.black_id] ?? ""}`}>{mine && m.status !== "terminada" ? "Jugar" : "Ver"}</button>
      </span>
    </li>
  );
}

function GroupsView({ d, me, onMatch }: { d: TournamentData; me: string; onMatch: (id: string) => void }) {
  const groups = [...new Set(d.entries.flatMap((e) => (e.grp ? [e.grp] : [])))].sort();
  if (!groups.length) return <Panel><p className="text-sm text-muted-foreground">Los grupos se sortean cuando se complete el cupo.</p></Panel>;
  const all = d.matches.map(toT);
  return (
    <div className={`grid gap-5 ${groups.length > 1 ? "xl:grid-cols-2" : ""}`}>
      {groups.map((g) => {
        const ids = d.entries.filter((e) => e.grp === g).sort((x, y) => (x.seed ?? 0) - (y.seed ?? 0)).map((e) => e.user_id);
        const rows = standings(ids, all);
        const games = d.matches.filter((m) => m.phase === "grupos" && m.grp === g);
        return (
          <Panel key={g}>
            <h3 className="text-lg font-bold">Grupo {g}</h3>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[20rem] text-sm">
                <caption className="sr-only">Tabla del grupo {g}</caption>
                <thead><tr className="text-left text-xs text-muted-foreground"><th className="pb-2 pr-2 font-semibold">#</th><th className="pb-2 font-semibold">Jugador</th><th className="pb-2 text-center font-semibold" title="Partidas jugadas">PJ</th><th className="pb-2 text-center font-semibold" title="Ganadas">G</th><th className="pb-2 text-center font-semibold" title="Tablas">T</th><th className="pb-2 text-center font-semibold" title="Perdidas">P</th><th className="pb-2 text-right font-semibold">Pts</th></tr></thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={r.id} className={`border-t ${i < QUALIFY ? "bg-success/10" : ""}`}>
                      <td className="py-2 pl-1 pr-2 font-bold">{i + 1}</td>
                      <td className="max-w-[9rem] py-2"><span className={`block truncate ${r.id === me ? "font-bold text-primary" : "font-medium"}`}>{d.names[r.id] ?? "Jugador"}{r.id === me ? " (tú)" : ""}</span></td>
                      <td className="py-2 text-center">{r.played}</td><td className="py-2 text-center">{r.won}</td><td className="py-2 text-center">{r.drawn}</td><td className="py-2 text-center">{r.lost}</td>
                      <td className="py-2 pr-1 text-right font-bold">{r.points}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">En verde, los {QUALIFY} puestos que clasifican.</p>
            {[1, 2, 3].map((round) => (
              <div key={round} className="mt-4">
                <h4 className="text-xs font-semibold uppercase tracking-widest text-primary">Fecha {round}</h4>
                <ul className="mt-2 grid gap-2 sm:grid-cols-2">{games.filter((m) => m.round === round).map((m) => <MatchLine key={m.id} m={m} names={d.names} me={me} onOpen={onMatch} />)}</ul>
              </div>
            ))}
          </Panel>
        );
      })}
    </div>
  );
}

function BracketBox({ title, m, names, me, onMatch, placeholders }: { title: string; m: MatchLite | undefined; names: Names; me: string; onMatch: (id: string) => void; placeholders: [string, string] }) {
  const winner = m ? knockoutWinner(toT(m)) : null;
  const row = (id: string | undefined, fallback: string, white: boolean) => (
    <span className={`grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 px-3 py-2.5 text-sm ${id && winner === id ? "bg-success/15 font-bold" : ""}`}>
      <span className={`h-3 w-3 rounded-full ${white ? "border border-navy bg-white" : "bg-navy"}`} aria-hidden="true" />
      <span className={`min-w-0 truncate ${id ? (id === me ? "text-primary" : "") : "text-muted-foreground"}`}>{id ? names[id] ?? "Jugador" : fallback}</span>
      {id && winner === id && <Check className="h-4 w-4 text-success" aria-label="Avanza" />}
    </span>
  );
  return (
    <div className="w-full min-w-0 max-w-xs">
      <p className="mb-1.5 text-xs font-semibold uppercase tracking-widest text-primary">{title}</p>
      <div className="divide-y overflow-hidden rounded-xl border bg-card shadow-soft">
        {row(m?.white_id, placeholders[0], true)}
        {row(m?.black_id, placeholders[1], false)}
      </div>
      <div className="mt-1.5 flex min-h-9 items-center justify-between gap-2 text-xs">
        <span className={m?.status === "en_juego" ? "font-bold text-coral" : "text-muted-foreground"}>{m ? (m.result ? `${scoreText(m)}${m.result === "1/2-1/2" ? " · avanzan negras" : ""}` : scoreText(m)) : "Por definir"}</span>
        {m && <button type="button" onClick={() => onMatch(m.id)} className="min-h-9 rounded-lg px-2 font-semibold text-primary hover:bg-accent">{(m.white_id === me || m.black_id === me) && m.status !== "terminada" ? "Jugar" : "Ver"}</button>}
      </div>
    </div>
  );
}

function BracketView({ d, me, onMatch }: { d: TournamentData; me: string; onMatch: (id: string) => void }) {
  const semis = d.matches.filter((m) => m.phase === "semifinal").sort((x, y) => x.slot - y.slot);
  const final = d.matches.find((m) => m.phase === "final");
  const champion = d.tournament.champion_id ? d.names[d.tournament.champion_id] : null;
  const eight = d.tournament.size === 8;
  return (
    <Panel>
      <h3 className="text-lg font-bold">Llaves de eliminación</h3>
      <p className="mt-1 text-sm text-muted-foreground">{eight ? "El primero de cada grupo enfrenta al segundo del otro. Los ganadores juegan la final." : "Los dos primeros del grupo juegan la final."}</p>
      <div className={`mt-5 grid items-center gap-6 ${eight ? "lg:grid-cols-[1fr_auto_1fr_auto_auto]" : "sm:grid-cols-[1fr_auto_auto]"}`}>
        {eight && (
          <div className="grid gap-6">
            <BracketBox title="Semifinal 1" m={semis[0]} names={d.names} me={me} onMatch={onMatch} placeholders={["1.º del Grupo A", "2.º del Grupo B"]} />
            <BracketBox title="Semifinal 2" m={semis[1]} names={d.names} me={me} onMatch={onMatch} placeholders={["1.º del Grupo B", "2.º del Grupo A"]} />
          </div>
        )}
        {eight && <div className="hidden h-40 w-10 rounded-r-2xl border-y-2 border-r-2 border-primary/40 lg:block" aria-hidden="true" />}
        <BracketBox title="Final" m={final} names={d.names} me={me} onMatch={onMatch} placeholders={eight ? ["Ganador semifinal 1", "Ganador semifinal 2"] : ["1.º del grupo", "2.º del grupo"]} />
        <div className="hidden h-0.5 w-10 bg-primary/40 sm:block" aria-hidden="true" />
        <div className={`grid w-full max-w-[12rem] justify-items-center rounded-2xl border-2 p-4 text-center ${champion ? "border-gold bg-gold/20" : "border-dashed"}`}>
          <Trophy className={`h-10 w-10 ${champion ? "text-navy" : "text-muted-foreground"}`} />
          <p className="mt-2 text-xs font-semibold uppercase tracking-widest text-muted-foreground">Campeón</p>
          <p className="mt-1 max-w-full break-words font-bold">{champion ?? "Por definir"}</p>
        </div>
      </div>
    </Panel>
  );
}

function RulesView({ size }: { size: number }) {
  const rules = [
    `Cada jugador tiene ${CLOCK_MS / 60000} minutos por partida. Si el reloj llega a cero, pierde.`,
    "La partida empieza cuando los dos jugadores se presentan al tablero. Las blancas mueven primero.",
    `Si tu rival no se presenta ${ABSENCE_MS / 60000} minutos después de ti, puedes reclamar la victoria.`,
    "Clasificatorios: 1 punto por victoria, medio punto por tablas. Desempate: puntos, victorias, resultado entre los empatados y sorteo inicial.",
    `Clasifican los ${QUALIFY} primeros de cada grupo${size === 8 ? "; en semifinales, el primero de un grupo enfrenta al segundo del otro" : " y juegan la final"}.`,
    "En eliminación directa no hay empate: si la partida termina en tablas, avanza quien jugó con negras.",
    "Puedes ofrecer tablas o rendirte en cualquier momento. Todas las jugadas las valida la plataforma.",
    "En esta demostración los rivales son simulados: sus partidas entre sí se resuelven cuando terminas la tuya de esa fecha.",
  ];
  return <Panel><h3 className="text-lg font-bold">Reglas del campeonato</h3><ol className="mt-3 list-decimal space-y-2 pl-5 text-sm">{rules.map((r) => <li key={r}>{r}</li>)}</ol></Panel>;
}

export function ChessTournament({ id, vista, onBack, onVista, onMatch }: { id: string; vista: string | undefined; onBack: () => void; onVista: (v: string) => void; onMatch: (matchId: string) => void }) {
  const demo = useChessDemo();
  const user = demo.user;
  const found = demo.state.tournaments.find((x) => x.id === id);
  const count = demo.state.entries.filter((e) => e.tournament_id === id).length;
  const joined = demo.state.entries.some((e) => e.tournament_id === id && e.user_id === ME);
  const filling = found?.status === "inscripcion" && joined && count < (found?.size ?? 0);
  const run = demo.run;
  // Demostración: tras inscribirse, los cupos libres se llenan con rivales simulados.
  useEffect(() => {
    if (!filling) return;
    const timer = setTimeout(() => { run((s, now) => { const bot = nextBot(s, id); return bot ? joinTournament(s, id, bot, now, Math.random) : { state: s }; }); }, 1300);
    return () => clearTimeout(timer);
  }, [filling, count, id, run]);

  const back = <GhostBtn onClick={onBack}><ArrowLeft className="h-4 w-4" />Volver a los campeonatos</GhostBtn>;
  if (!found) return <div>{back}<Panel className="mt-4"><p className="text-sm">Este campeonato no existe o fue eliminado.</p></Panel></div>;
  const d: TournamentData = {
    tournament: found, names: demo.names,
    entries: demo.state.entries.filter((e) => e.tournament_id === id).sort((x, y) => x.joined_at.localeCompare(y.joined_at)),
    matches: demo.state.matches.filter((m) => m.tournament_id === id).sort((x, y) => x.slot - y.slot),
  };
  const busy = false;

  const t = d.tournament;
  const tab = TABS.some(([k]) => k === vista) ? vista : "resumen";
  const chip = STATUS_CHIP[t.status] ?? { label: t.status, tone: "accent" as const };
  const inside = d.entries.some((e) => e.user_id === user.id);
  const myGames = d.matches.filter((m) => (m.white_id === user.id || m.black_id === user.id) && m.status !== "terminada");
  const live = d.matches.filter((m) => m.status === "en_juego" && m.white_id !== user.id && m.black_id !== user.id);
  const champion = t.champion_id ? d.names[t.champion_id] : null;
  const act = (fn: (s: Parameters<Parameters<typeof run>[0]>[0], now: number) => DemoOut, okText: string) => {
    const res = run(fn);
    if (res.error) toast.error(res.error); else toast.success(okText);
  };

  return (
    <div>
      {back}
      <div className="mt-4 flex flex-wrap items-center gap-2"><Chip tone={chip.tone}>{chip.label}</Chip>{inside && <Chip>Estás inscrito</Chip>}<Chip>{t.size} jugadores</Chip></div>
      <h1 className="mt-2 break-words text-2xl font-bold sm:text-3xl">{t.name}</h1>
      <Stepper status={t.status} size={t.size} />

      <div className="mt-5 flex gap-1 overflow-x-auto rounded-2xl bg-secondary p-1" role="tablist" aria-label="Secciones del campeonato">
        {TABS.map(([k, name]) => <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => onVista(k)} className={`min-h-11 flex-1 whitespace-nowrap rounded-xl px-3 text-sm font-semibold transition ${tab === k ? "bg-card shadow-soft" : "text-muted-foreground hover:text-foreground"}`}>{name}</button>)}
      </div>

      <div className="mt-5">
        {tab === "resumen" && (
          <div className="grid gap-5 lg:grid-cols-3">
            <div className="min-w-0 space-y-5 lg:col-span-2">
              {t.status === "terminado" && (
                <Panel className="border-gold bg-gold/15 text-center">
                  <Trophy className="mx-auto h-12 w-12 text-navy" />
                  <p className="mt-2 text-xs font-semibold uppercase tracking-widest text-muted-foreground">Campeón del campeonato</p>
                  <p className="mt-1 break-words text-2xl font-bold">{champion ?? "Por confirmar"}</p>
                  {t.champion_id === user.id && <p className="mt-2 text-sm font-semibold text-success">¡Felicitaciones, ganaste el campeonato!</p>}
                </Panel>
              )}
              {t.status === "inscripcion" && (
                <Panel>
                  <h2 className="flex items-center gap-2 text-lg font-bold"><UserPlus className="h-5 w-5 text-primary" />Inscripción</h2>
                  <p className="mt-1 text-sm text-muted-foreground" role="status">{d.entries.length} de {t.size} inscritos. {t.size - d.entries.length === 1 ? "Falta 1 jugador" : `Faltan ${t.size - d.entries.length} jugadores`} para sortear los grupos y empezar.{inside ? " Los cupos libres se están llenando con rivales simulados…" : " Al inscribirte, los cupos libres se llenan con rivales simulados."}</p>
                  <div className="mt-4 grid gap-2 sm:flex sm:flex-wrap">
                    {inside
                      ? <GhostBtn disabled={busy} onClick={() => act((s) => leaveTournament(s, id), "Te retiraste del campeonato")}>Retirarme</GhostBtn>
                      : <PrimaryBtn disabled={busy} onClick={() => act((s, now) => joinTournament(s, id, ME, now, Math.random), "Quedaste inscrito")}>Inscribirme</PrimaryBtn>}
                  </div>
                </Panel>
              )}
              {t.status !== "inscripcion" && t.status !== "terminado" && inside && (
                <Panel>
                  <h2 className="flex items-center gap-2 text-lg font-bold"><Swords className="h-5 w-5 text-primary" />Tus partidas pendientes</h2>
                  {myGames.length === 0
                    ? <p className="mt-2 text-sm text-muted-foreground">No tienes partidas por jugar ahora. {t.status === "grupos" ? "Espera a que terminen las demás partidas del grupo." : "Sigue las llaves para ver quién avanza."}</p>
                    : <ul className="mt-3 space-y-2">{myGames.map((m) => {
                        const rival = m.white_id === user.id ? m.black_id : m.white_id;
                        return (
                          <li key={m.id} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-xl border p-3 sm:grid-cols-[auto_minmax(0,1fr)_auto]">
                            <Avatar name={d.names[rival] ?? "Jugador"} />
                            <span className="min-w-0"><span className="block truncate font-semibold">vs. {d.names[rival] ?? "Jugador"}</span><span className="block text-xs text-muted-foreground">{PHASE_LABEL[m.phase as Phase]}{m.phase === "grupos" ? ` · Fecha ${m.round}` : ""} · juegas con {m.white_id === user.id ? "blancas" : "negras"}{m.status === "en_juego" ? " · en juego" : ""}</span></span>
                            <PrimaryBtn className="col-span-2 sm:col-span-1" onClick={() => onMatch(m.id)} aria-label={`Ir al tablero contra ${d.names[rival] ?? "Jugador"}`}>{m.status === "en_juego" ? "Volver al tablero" : "Ir al tablero"}<ArrowRight className="h-4 w-4" /></PrimaryBtn>
                          </li>
                        );
                      })}</ul>}
                </Panel>
              )}
              {live.length > 0 && (
                <Panel>
                  <h2 className="flex items-center gap-2 text-lg font-bold"><Radio className="h-5 w-5 text-coral" />En juego ahora</h2>
                  <ul className="mt-3 space-y-2">{live.map((m) => (
                    <li key={m.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border p-3 text-sm">
                      <span className="min-w-0 truncate"><b>{d.names[m.white_id] ?? "Jugador"}</b> vs. <b>{d.names[m.black_id] ?? "Jugador"}</b> <span className="text-xs text-muted-foreground">· {PHASE_LABEL[m.phase as Phase]} · jugada {Math.floor(m.ply / 2) + 1}</span></span>
                      <GhostBtn onClick={() => onMatch(m.id)} aria-label={`Ver en vivo ${d.names[m.white_id] ?? ""} contra ${d.names[m.black_id] ?? ""}`}><Eye className="h-4 w-4" />Ver</GhostBtn>
                    </li>
                  ))}</ul>
                </Panel>
              )}
              {t.status !== "inscripcion" && (
                <Panel>
                  <h2 className="text-lg font-bold">Últimos resultados</h2>
                  {d.matches.some((m) => m.result)
                    ? <ul className="mt-3 space-y-2 text-sm">{d.matches.filter((m) => m.result).slice(-6).reverse().map((m) => <li key={m.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 rounded-xl bg-secondary p-3"><span className="min-w-0 truncate">{d.names[m.white_id] ?? "Jugador"} <b>{scoreText(m)}</b> {d.names[m.black_id] ?? "Jugador"}</span><span className="text-xs text-muted-foreground">{PHASE_LABEL[m.phase as Phase]}{m.reason ? ` · ${REASON_LABEL[m.reason] ?? m.reason}` : ""}</span></li>)}</ul>
                    : <p className="mt-2 text-sm text-muted-foreground">Todavía no hay partidas terminadas.</p>}
                </Panel>
              )}
            </div>
            <Panel className="lg:self-start">
              <h2 className="font-bold">Participantes ({d.entries.length}/{t.size})</h2>
              <ul className="mt-3 space-y-2">
                {d.entries.map((e) => <li key={e.user_id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2.5 text-sm"><Avatar name={d.names[e.user_id] ?? "Jugador"} /><span className={`min-w-0 truncate ${e.user_id === user.id ? "font-bold text-primary" : "font-medium"}`}>{d.names[e.user_id] ?? "Jugador"}{e.user_id === user.id ? " (tú)" : ""}</span>{e.grp && <Chip>Grupo {e.grp}</Chip>}</li>)}
                {Array.from({ length: Math.max(0, t.size - d.entries.length) }, (_, i) => <li key={i} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2.5 text-sm text-muted-foreground"><span className="grid h-9 w-9 place-items-center rounded-full border border-dashed" aria-hidden="true">?</span>Cupo disponible</li>)}
              </ul>
            </Panel>
          </div>
        )}
        {tab === "grupos" && <GroupsView d={d} me={user.id} onMatch={onMatch} />}
        {tab === "llaves" && <BracketView d={d} me={user.id} onMatch={onMatch} />}
        {tab === "reglas" && <RulesView size={t.size} />}
      </div>
    </div>
  );
}
