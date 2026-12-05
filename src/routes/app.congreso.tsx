import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Play, Pause, RotateCcw, Hand, Users, Clock, Trophy, Gavel, FileText, CalendarDays, CheckCircle2, Mic } from "lucide-react";
import { PageHeader, Panel, Chip, PrimaryBtn, GhostBtn, Bar } from "@/components/ui-kit";
import { useApp } from "@/lib/app-store";
import { councilCan, type CouncilRole } from "@/lib/progress";

export const Route = createFileRoute("/app/congreso")({
  head: () => ({
    meta: [
      { title: "Concejo Simulado — Liderazgo Valiente" },
      { name: "description", content: "Salas de debate, roles, cronómetro y votación en el Concejo Simulado." },
      { property: "og:title", content: "Concejo Simulado — Liderazgo Valiente" },
      { property: "og:description", content: "Salas de debate, roles, cronómetro y votación en el Concejo Simulado." },
      { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Congreso,
});

type Speech = { n: string; s: string; t: string; likes: number; liked: boolean };
type Room = {
  id: string; name: string; type: string; live: boolean; when: string; members: number; xp: number; speakSecs: number;
  bill: { title: string; summary: string; author: string; objective: string; duration: string; rules: string[]; yes: number; no: number; abstain: number };
  agenda: string[];
  /** Concejales simulados que piden la palabra, con lo que dirán. */
  bench: { n: string; s: string; t: string }[];
  seed: { n: string; s: string; t: string; likes: number }[];
};

const rooms: Room[] = [
  { id: "c1", name: "Sala Plenaria Cúcuta", type: "Concejo municipal", live: true, when: "En sesión ahora", members: 28, xp: 150, speakSecs: 180,
    bill: { title: "Proyecto de Acuerdo 014 — Presupuesto participativo juvenil", summary: "Destina el 5% del presupuesto de inversión a proyectos elegidos por jóvenes.", author: "Bancada Juvenil Norte", objective: "Aprobar o negar en segundo debate con argumentos fiscales y sociales.", duration: "45 min", rules: ["3 min por intervención", "1 réplica por bancada", "Votación nominal"], yes: 14, no: 6, abstain: 2 },
    agenda: ["Llamado a lista", "Lectura del proyecto", "Debate", "Votación", "Cierre"],
    bench: [
      { n: "Juan D. Ramírez", s: "A favor", t: "Con el 5% podemos financiar al menos 40 iniciativas juveniles al año." },
      { n: "Valentina Cruz", s: "Propuesta", t: "Propongo que cada proyecto tenga un informe público de ejecución." },
    ],
    seed: [
      { n: "Santiago Rojas", s: "A favor", t: "Los jóvenes necesitamos decidir sobre lo que nos afecta.", likes: 12 },
      { n: "Laura Méndez", s: "En contra", t: "Primero definamos mecanismos de control del gasto.", likes: 8 },
    ] },
  { id: "c2", name: "Comisión Primera", type: "Comisión de gobierno", live: true, when: "En sesión ahora", members: 12, xp: 100, speakSecs: 120,
    bill: { title: "Proyecto 015 — Veeduría juvenil de obras", summary: "Crea una veeduría juvenil que audita contratos de infraestructura.", author: "Laura Méndez", objective: "Primer debate: ajustar articulado.", duration: "30 min", rules: ["2 min por intervención", "Proposiciones por escrito"], yes: 5, no: 3, abstain: 1 },
    agenda: ["Instalación", "Ponencia", "Debate", "Votación", "Cierre"],
    bench: [
      { n: "Andrés Peña", s: "En contra", t: "La veeduría duplicaría funciones de la Contraloría municipal." },
      { n: "Camila Torres", s: "A favor", t: "Una veeduría juvenil acerca el control ciudadano a los barrios." },
    ],
    seed: [
      { n: "Laura Méndez", s: "A favor", t: "Los jóvenes usamos las obras; debemos poder revisarlas.", likes: 6 },
    ] },
  { id: "c3", name: "Cámara Binacional", type: "Congreso simulado", live: false, when: "Sábado · 9:00 AM", members: 40, xp: 200, speakSecs: 240,
    bill: { title: "Proyecto de Ley 22 — Empleo juvenil en frontera", summary: "Incentivos tributarios a empresas que contraten jóvenes de zonas de frontera.", author: "Bancada Frontera", objective: "Debate de control y votación en plenaria.", duration: "60 min", rules: ["4 min por intervención", "Moción de orden permitida"], yes: 0, no: 0, abstain: 0 },
    agenda: ["Llamado a lista", "Ponencia", "Debate", "Votación", "Cierre"], bench: [], seed: [] },
];

const roles: { k: CouncilRole; d: string; icon: string }[] = [
  { k: "Concejal", d: "Debate y vota", icon: "🗳️" },
  { k: "Presidente/a", d: "Modera, da la palabra y vota", icon: "🔨" },
  { k: "Secretario/a", d: "Lleva el orden del día y el acta", icon: "📜" },
  { k: "Ponente", d: "Defiende el proyecto y vota", icon: "🎤" },
  { k: "Veedor/a ciudadano", d: "Observa y entrega un informe", icon: "👁️" },
];

type Session = {
  step: number; votes: { yes: number; no: number; abstain: number }; voted: string | null;
  queue: string[]; speaker: string | null; speeches: Speech[];
  closed: boolean; report: boolean; enrolled: boolean;
};

function newSession(r: Room): Session {
  return {
    step: r.live ? r.agenda.indexOf("Debate") : 0,
    votes: { yes: r.bill.yes, no: r.bill.no, abstain: r.bill.abstain }, voted: null,
    queue: r.bench.map((b) => b.n), speaker: null,
    speeches: r.seed.map((x) => ({ ...x, liked: false })),
    closed: false, report: false, enrolled: false,
  };
}

function fmt(s: number) { return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`; }

function Congreso() {
  const app = useApp();
  const [roomId, setRoomId] = useState(rooms[0]!.id);
  const room = rooms.find((r) => r.id === roomId)!;
  const [sessions, setSessions] = useState<Record<string, Session>>(() => Object.fromEntries(rooms.map((r) => [r.id, newSession(r)])));
  const s = sessions[roomId]!;
  const patch = (p: Partial<Session>) => setSessions((all) => ({ ...all, [roomId]: { ...all[roomId]!, ...p } }));
  const [role, setRole] = useState<CouncilRole>("Concejal");
  const can = councilCan(role);
  const [text, setText] = useState("");
  const [report, setReport] = useState("");
  const [stance, setStance] = useState("A favor");
  const [time, setTime] = useState(room.speakSecs);
  const [running, setRunning] = useState(false);
  const [xp, setXp] = useState(0);
  const [rewarded, setRewarded] = useState<string[]>([]);

  const debateIdx = room.agenda.indexOf("Debate");
  const voteIdx = room.agenda.indexOf("Votación");
  const closeIdx = room.agenda.length - 1;
  const active = room.live && !s.closed;
  const inDebate = active && s.step === debateIdx;
  const inVote = active && s.step === voteIdx;
  const myTurn = s.speaker === "Tú";

  const gain = (n: number, msg: string) => { setXp((x) => x + n); app.gain(n, msg); };

  const selectRoom = (id: string) => {
    const r = rooms.find((x) => x.id === id)!;
    setRoomId(id); setRunning(false); setTime(r.speakSecs); setText(""); setReport("");
  };

  // Cronómetro del uso de la palabra
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setTime((v) => Math.max(0, v - 1)), 1000);
    return () => clearInterval(t);
  }, [running]);
  useEffect(() => {
    if (!running || time > 0) return;
    setRunning(false);
    toast.warning(myTurn ? "⏰ Se agotó tu tiempo. Perdiste el uso de la palabra." : "⏰ Tiempo agotado");
    patch({ speaker: null });
  }, [time, running]); // eslint-disable-line react-hooks/exhaustive-deps

  const grant = () => {
    const next = s.queue[0];
    if (!next) return;
    const line = room.bench.find((b) => b.n === next);
    patch({
      queue: s.queue.slice(1), speaker: next,
      speeches: line ? [{ ...line, likes: 0, liked: false }, ...s.speeches] : s.speeches,
    });
    setTime(room.speakSecs); setRunning(true);
    toast(next === "Tú" ? "🎤 Tienes la palabra. Escribe tu intervención." : `La presidencia da la palabra a ${next}`);
  };

  // Si no presides, la mesa directiva (simulada) va dando la palabra hasta llegar a tu turno.
  useEffect(() => {
    if (!inDebate || can.moderate || myTurn || !s.queue.includes("Tú")) return;
    const t = setTimeout(grant, 2500);
    return () => clearTimeout(t);
  }, [inDebate, can.moderate, myTurn, s.queue]); // eslint-disable-line react-hooks/exhaustive-deps

  const askFloor = () => {
    if (!can.speak) { toast.info(`Como ${role} no intervienes en el debate.`); return; }
    if (!inDebate) { toast.info("La palabra se pide durante el punto de Debate."); return; }
    if (myTurn || s.queue.includes("Tú")) return;
    patch({ queue: [...s.queue, "Tú"] });
    toast(can.moderate ? "Te inscribiste en la lista de oradores" : "Solicitud enviada a la presidencia");
  };

  const speak = () => {
    if (!myTurn) { toast.error("Pide la palabra y espera tu turno para intervenir"); return; }
    if (text.trim().length < 15) { toast.error("Tu argumento debe tener al menos 15 caracteres"); return; }
    patch({ speeches: [{ n: "Tú", s: stance, t: text.trim(), likes: 0, liked: false }, ...s.speeches], speaker: null });
    setText(""); setRunning(false); setTime(room.speakSecs);
    gain(60, "Intervención registrada");
  };

  const close = (extra: Partial<Session> = {}) => {
    patch({ ...extra, step: closeIdx, closed: true, speaker: null, queue: [] });
    setRunning(false);
    if (!rewarded.includes(roomId)) { setRewarded([...rewarded, roomId]); gain(room.xp, `Sesión completada: ${room.name}`); }
  };

  const advance = () => {
    if (s.step + 1 >= closeIdx) { close(); return; }
    patch({ step: s.step + 1, speaker: null });
    setRunning(false);
    gain(20, `Punto evacuado: ${room.agenda[s.step]}`);
  };

  const cast = (k: "yes" | "no" | "abstain", label: string) => {
    if (s.voted || !inVote || !can.vote) return;
    const votes = { ...s.votes, [k]: s.votes[k] + 1 };
    gain(40, `Voto registrado: ${label}`);
    // Quien lleva el orden del día cierra la sesión; para los demás la mesa la cierra tras la votación.
    if (can.agenda) patch({ votes, voted: label }); else close({ votes, voted: label });
  };

  const sendReport = () => {
    if (report.trim().length < 30) { toast.error("Escribe al menos 30 caracteres"); return; }
    patch({ report: true }); setReport("");
    gain(50, role === "Secretario/a" ? "Acta de la sesión entregada" : "Informe de veeduría entregado");
  };

  const total = Math.max(1, s.votes.yes + s.votes.no + s.votes.abstain);
  const pct = (n: number) => Math.round((n / total) * 100);
  const approved = s.votes.yes > s.votes.no;
  const tone = time < 30 ? "text-coral" : time < 60 ? "text-warning" : "text-primary";

  return (
    <div>
      <PageHeader eyebrow="Democracia en acción" title="Concejo Simulado" desc="Elige una sala, asume un rol, pide la palabra, debate con tiempo y vota."
        action={<div className="flex flex-wrap gap-2"><Chip tone="gold">🏆 {xp} XP en sesión</Chip><Chip tone="violet">Rol: {role}</Chip></div>} />

      {/* Salas */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {rooms.map((r) => {
          const rs = sessions[r.id]!;
          return (
            <button key={r.id} onClick={() => selectRoom(r.id)}
              className={`rounded-2xl border p-4 text-left transition ${r.id === roomId ? "border-primary bg-accent ring-2 ring-primary/30" : "bg-card hover:bg-accent/50"}`}>
              <div className="flex items-center justify-between gap-2">
                <Chip tone={rs.closed ? "success" : r.live ? "coral" : "warning"}>{rs.closed ? "✓ Finalizada" : r.live ? "● En vivo" : "Programada"}</Chip>
                <span className="flex items-center gap-1 text-xs text-muted-foreground"><Users className="h-3.5 w-3.5" />{r.members}</span>
              </div>
              <p className="mt-3 font-bold">{r.name}</p>
              <p className="text-xs text-muted-foreground">{r.type} · {r.when} · +{r.xp} XP</p>
            </button>
          );
        })}
      </div>

      {/* Roles */}
      <Panel className="mt-6">
        <h3 className="font-bold">Elige tu rol</h3>
        <div className="mt-4 grid gap-3 min-[430px]:grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
          {roles.map((r) => (
            <button key={r.k} disabled={s.closed} onClick={() => { if (r.k === role) return; setRole(r.k); patch({ queue: s.queue.filter((q) => q !== "Tú"), speaker: myTurn ? null : s.speaker }); toast(`Ahora eres ${r.k}`); }}
              className={`rounded-xl border p-3 text-left transition disabled:opacity-60 ${role === r.k ? "border-primary bg-primary text-primary-foreground" : "hover:bg-accent"}`}>
              <span className="text-2xl">{r.icon}</span>
              <p className="mt-1 text-sm font-semibold">{r.k}</p>
              <p className={`text-xs ${role === r.k ? "opacity-80" : "text-muted-foreground"}`}>{r.d}</p>
            </button>
          ))}
        </div>
      </Panel>

      {/* Sala programada */}
      {!room.live && (
        <Panel className="mt-6 border-warning/40 bg-warning/10">
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
            <div className="min-w-0"><p className="flex items-center gap-2 font-bold"><CalendarDays className="h-4 w-4 shrink-0" />Esta sesión inicia el {room.when.toLowerCase()}</p><p className="mt-1 text-sm text-muted-foreground">Inscríbete para reservar tu curul. Mientras tanto puedes leer la ficha y preparar tus argumentos.</p></div>
            <PrimaryBtn disabled={s.enrolled} onClick={() => { patch({ enrolled: true }); app.note(`Inscripción a ${room.name} (${room.when})`); toast.success(`Curul reservada como ${role}. Te avisaremos antes de iniciar.`); }}>{s.enrolled ? <><CheckCircle2 className="h-4 w-4" />Inscrito/a</> : "Inscribirme"}</PrimaryBtn>
          </div>
        </Panel>
      )}

      {/* Cierre */}
      {s.closed && (
        <Panel className="mt-6 border-success/40 bg-success/10">
          <p className="text-xs font-semibold uppercase tracking-widest text-success">Sesión finalizada</p>
          <h2 className="mt-1 text-xl font-bold sm:text-2xl">El proyecto fue {approved ? "aprobado" : "negado"}: {s.votes.yes} a favor, {s.votes.no} en contra, {s.votes.abstain} abstenciones</h2>
          <p className="mt-2 text-sm text-muted-foreground">{s.voted ? `Tu voto: ${s.voted}. ` : can.vote ? "No votaste en esta sesión. " : ""}Ganaste {xp} XP en esta jornada.</p>
          {can.report && !s.report && (
            <div className="mt-4">
              <label className="text-sm font-semibold" htmlFor="acta">{role === "Secretario/a" ? "Redacta el acta: asistentes, decisiones y resultado" : "Informe de veeduría: ¿se respetaron las reglas y los tiempos?"}</label>
              <textarea id="acta" value={report} onChange={(e) => setReport(e.target.value)} className="mt-2 h-24 w-full rounded-xl border bg-background p-3 text-sm" placeholder="Escribe aquí (mínimo 30 caracteres)..." />
              <PrimaryBtn className="mt-2 w-full sm:w-auto" onClick={sendReport}>Entregar · +50 XP</PrimaryBtn>
            </div>
          )}
          {s.report && <p className="mt-3 text-sm font-semibold text-success">✓ Documento entregado a la mesa directiva.</p>}
          <GhostBtn className="mt-4 w-full sm:w-auto" onClick={() => { setSessions({ ...sessions, [roomId]: newSession(room) }); setTime(room.speakSecs); }}><RotateCcw className="h-4 w-4" />Repetir la simulación</GhostBtn>
        </Panel>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        {/* Ficha */}
        <Panel className="lg:col-span-2">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase text-primary"><FileText className="h-4 w-4" />Ficha de la actividad</div>
          <h2 className="mt-3 text-xl font-bold sm:text-2xl">{room.bill.title}</h2>
          <p className="mt-2 text-muted-foreground">{room.bill.summary}</p>
          <div className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
            <div className="rounded-xl bg-secondary p-3"><p className="text-xs text-muted-foreground">Autor</p><p className="font-semibold">{room.bill.author}</p></div>
            <div className="rounded-xl bg-secondary p-3"><p className="text-xs text-muted-foreground">Duración</p><p className="font-semibold">{room.bill.duration}</p></div>
            <div className="rounded-xl bg-secondary p-3"><p className="text-xs text-muted-foreground">Recompensa</p><p className="font-semibold">+{room.xp} XP</p></div>
          </div>
          <p className="mt-4 text-sm"><b>Objetivo:</b> {room.bill.objective}</p>
          <div className="mt-2 flex flex-wrap gap-2">{room.bill.rules.map((r) => <Chip key={r}>{r}</Chip>)}</div>

          <h3 className="mt-6 font-bold">Votación</h3>
          <div className="mt-3 space-y-3">
            {([["A favor", s.votes.yes, "bg-success"], ["En contra", s.votes.no, "bg-coral"], ["Abstención", s.votes.abstain, "bg-muted-foreground"]] as const).map(([l, n, c]) => (
              <div key={l}>
                <div className="flex justify-between text-sm"><span>{l}</span><span className="font-semibold">{n} · {pct(n)}%</span></div>
                <div className="mt-1 h-3 overflow-hidden rounded-full bg-secondary"><div className={`h-full ${c} transition-all duration-500`} style={{ width: `${pct(n)}%` }} /></div>
              </div>
            ))}
          </div>
          <div className="mt-6 grid gap-3 sm:flex sm:flex-wrap sm:items-center">
            {!room.live ? <p className="text-sm text-muted-foreground">La votación se habilitará cuando inicie la sesión.</p>
              : s.voted ? <p className="font-semibold text-primary">Tu voto: {s.voted}</p>
              : !can.vote ? <p className="text-sm text-muted-foreground">Como {role} no votas: tu tarea es {role === "Secretario/a" ? "llevar el orden del día y el acta" : "observar y entregar tu informe"}.</p>
              : s.closed ? <p className="text-sm text-muted-foreground">La votación ya cerró.</p>
              : !inVote ? <p className="text-sm text-muted-foreground">La votación se abre cuando el orden del día llegue al punto «Votación».</p>
              : <>
                <PrimaryBtn onClick={() => cast("yes", "A favor")}>Votar a favor</PrimaryBtn>
                <GhostBtn onClick={() => cast("no", "En contra")}>En contra</GhostBtn>
                <GhostBtn onClick={() => cast("abstain", "Abstención")}>Abstenerme</GhostBtn>
              </>}
          </div>
        </Panel>

        <div className="space-y-6">
          {/* Cronómetro */}
          <Panel className="text-center">
            <div className="flex items-center justify-center gap-2 text-sm font-semibold text-muted-foreground"><Clock className="h-4 w-4" />Uso de la palabra</div>
            <p className="mt-2 flex items-center justify-center gap-1.5 text-sm font-semibold"><Mic className="h-4 w-4 text-primary" />{s.speaker ? (myTurn ? "Tienes la palabra" : s.speaker) : "Nadie en uso de la palabra"}</p>
            <p className={`mt-3 font-display text-5xl font-bold tabular-nums ${tone}`}>{fmt(time)}</p>
            <Bar value={(time / room.speakSecs) * 100} className="mt-4" />
            {(can.moderate || myTurn) && active && (
              <div className="mt-4 flex justify-center gap-2">
                <PrimaryBtn onClick={() => setRunning(!running)}>{running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}{running ? "Pausar" : "Iniciar"}</PrimaryBtn>
                <GhostBtn aria-label="Reiniciar cronómetro" onClick={() => { setRunning(false); setTime(room.speakSecs); }}><RotateCcw className="h-4 w-4" /></GhostBtn>
              </div>
            )}
            {can.moderate && inDebate && s.queue.length > 0 && (
              <GhostBtn className="mt-3 w-full" onClick={grant}><Gavel className="h-4 w-4 shrink-0" /><span className="min-w-0 truncate">Dar la palabra a {s.queue[0]}</span></GhostBtn>
            )}
          </Panel>

          {/* Orden del día */}
          <Panel>
            <h3 className="font-bold">Orden del día</h3>
            <ol className="mt-4 space-y-2 text-sm">
              {room.agenda.map((a, i) => (
                <li key={a} className={`flex gap-3 rounded-lg px-2 py-1.5 ${i < s.step || s.closed ? "text-muted-foreground line-through" : i === s.step && room.live ? "bg-accent font-semibold text-primary" : ""}`}><span>{i + 1}.</span>{a}</li>
              ))}
            </ol>
            {active && can.agenda && (
              <GhostBtn className="mt-4 w-full" onClick={advance}>{s.step + 1 >= closeIdx ? "Cerrar la sesión" : `Pasar a: ${room.agenda[s.step + 1]}`}</GhostBtn>
            )}
            {inDebate && !can.agenda && (
              <GhostBtn className="mt-4 w-full" onClick={() => { patch({ step: voteIdx, speaker: null, queue: s.queue.filter((q) => q !== "Tú") }); setRunning(false); toast(can.speak ? "Moción aprobada: se cierra el debate y se abre la votación" : "La mesa cerró el debate y abrió la votación"); }}>
                {can.speak ? "Moción de suficiente ilustración" : "Esperar el cierre del debate"}
              </GhostBtn>
            )}
            {inVote && !can.vote && !can.agenda && <GhostBtn className="mt-4 w-full" onClick={() => close()}>Ver el resultado de la votación</GhostBtn>}
            {active && !can.agenda && <p className="mt-3 text-xs text-muted-foreground">La presidencia y la secretaría (simuladas) llevan el orden del día.</p>}
          </Panel>

          {/* Turnos */}
          <Panel>
            <h3 className="font-bold">Lista de oradores</h3>
            <ul className="mt-3 space-y-2 text-sm">
              {s.queue.length === 0 ? <li className="text-muted-foreground">Sin solicitudes</li> : s.queue.map((q, i) => <li key={q + i} className="flex gap-2"><span className="font-bold text-primary">{i + 1}</span><span className={q === "Tú" ? "font-semibold" : ""}>{q}</span></li>)}
            </ul>
            <GhostBtn className="mt-4 w-full" disabled={!inDebate || !can.speak || myTurn || s.queue.includes("Tú")} onClick={askFloor}><Hand className="h-4 w-4" />{myTurn ? "Tienes la palabra" : s.queue.includes("Tú") ? "En lista de espera" : "Pedir la palabra"}</GhostBtn>
            {!can.speak && <p className="mt-2 text-xs text-muted-foreground">Tu rol no interviene en el debate.</p>}
          </Panel>
        </div>
      </div>

      {/* Intervenciones */}
      <Panel className="mt-6">
        <h3 className="font-bold">Intervenciones</h3>
        {can.speak && active && (
          <>
            <div className="mt-4 flex flex-col gap-3 sm:flex-row">
              <select aria-label="Postura" value={stance} onChange={(e) => setStance(e.target.value)} disabled={!myTurn} className="min-h-11 rounded-xl border bg-background px-3 py-2.5 text-sm disabled:opacity-60">
                <option>A favor</option><option>En contra</option><option>Propuesta</option>
              </select>
              <input aria-label="Tu argumento" value={text} onChange={(e) => setText(e.target.value)} disabled={!myTurn} placeholder={myTurn ? "Escribe tu argumento..." : "Pide la palabra para intervenir"} className="min-h-11 min-w-0 flex-1 rounded-xl border bg-background px-3 py-2.5 text-sm disabled:opacity-60" />
              <PrimaryBtn onClick={speak} disabled={!myTurn}>Intervenir</PrimaryBtn>
            </div>
            {!myTurn && <p className="mt-2 text-xs text-muted-foreground">{inDebate ? "Solo puedes intervenir cuando la presidencia te da la palabra." : "Las intervenciones se hacen durante el punto de Debate."}</p>}
          </>
        )}
        {s.speeches.length === 0 && <p className="mt-4 text-sm text-muted-foreground">Aún no hay intervenciones en esta sala.</p>}
        <div className="mt-5 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {s.speeches.map((x, i) => (
            <div key={x.n + x.t} className="rounded-xl bg-secondary p-4">
              <div className="flex items-center justify-between gap-2"><p className="truncate font-semibold">{x.n}</p><Chip tone={x.s === "A favor" ? "success" : x.s === "En contra" ? "coral" : "violet"}>{x.s}</Chip></div>
              <p className="mt-2 text-sm text-muted-foreground">"{x.t}"</p>
              <button disabled={x.liked || x.n === "Tú"} onClick={() => patch({ speeches: s.speeches.map((y, j) => j === i ? { ...y, likes: y.likes + 1, liked: true } : y) })} className={`mt-3 min-h-9 text-xs font-semibold ${x.liked ? "text-success" : "text-primary"} disabled:cursor-default`}>👏 {x.likes} {x.liked ? "· valorado" : "buen argumento"}</button>
            </div>
          ))}
        </div>
      </Panel>

      <Panel className="mt-6">
        <div className="flex items-center gap-2 font-bold"><Trophy className="h-4 w-4 text-gold" />Ranking de la sesión</div>
        <div className="mt-4 grid gap-2 sm:grid-cols-3">
          {([["Santiago Rojas", 320], ["Laura Méndez", 280], ["Tú", xp]] as [string, number][]).sort((a, b) => b[1] - a[1]).map(([n, p], i) => (
            <div key={n} className="flex items-center justify-between rounded-xl bg-secondary p-3 text-sm"><span>{["🥇", "🥈", "🥉"][i]} {n}</span><b>{p} XP</b></div>
          ))}
        </div>
      </Panel>
    </div>
  );
}
