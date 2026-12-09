import { ClientOnly, createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { toast } from "sonner";
import { Play, Pause, RotateCcw, Hand, Users, Trophy, Gavel, FileText, CalendarDays, CheckCircle2, Mic, Radio, Target, ListOrdered } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { PageHeader, Panel, Chip, PrimaryBtn, GhostBtn } from "@/components/ui-kit";
import { CouncilLobby, type LobbySearch } from "@/components/council-lobby";
import { CouncilAdmin } from "@/components/council-admin";
import { CouncilVideoDemo } from "@/components/council-video-demo";
import { useApp, type CouncilState } from "@/lib/app-store";
import { councilCan, initials, type CouncilRole } from "@/lib/progress";
import { BANCADAS, COUNCIL_ROLE_INFO, MESA_ROLES, buildRoster, canEnterRoom, hemicycle, requestJoin, roleSeats, type CouncilRoom, type Lean, type Membership, type Person } from "@/lib/council";

const SEARCH_KEYS = ["vista", "q", "tipo", "estado", "ingreso", "sala", "gestion"] as const;
function cleanSearch(raw: Record<string, unknown>): LobbySearch {
  const out: LobbySearch = {};
  for (const key of SEARCH_KEYS) { const value = raw[key]; if (typeof value === "string" && value) out[key] = value; }
  return out;
}

export const Route = createFileRoute("/app/congreso")({
  validateSearch: cleanSearch,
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
type Room = CouncilRoom;

const roles = COUNCIL_ROLE_INFO;

const VOTE: Record<Lean, { label: string; fill: string; bar: string }> = {
  yes: { label: "A favor", fill: "bg-success text-navy", bar: "bg-success" },
  no: { label: "En contra", fill: "bg-coral text-navy", bar: "bg-coral" },
  abstain: { label: "Abstención", fill: "bg-muted-foreground text-navy-foreground", bar: "bg-muted-foreground" },
};
const STANCE: Record<Lean, string> = { yes: "A favor", no: "En contra", abstain: "Propuesta" };
/** Argumentos de muestra que usan los concejales simulados. */
const LINES: Record<Lean, string[]> = {
  yes: ["Invertir en jóvenes hoy reduce el gasto social de mañana.", "Este proyecto acerca las decisiones públicas a los barrios.", "La participación juvenil mejora la confianza en las instituciones."],
  no: ["No hay un estudio fiscal que respalde esta propuesta.", "Faltan indicadores claros para medir los resultados.", "Sin reglamentación previa, el proyecto es difícil de ejecutar."],
  abstain: ["Propongo un piloto de un año antes de hacerlo permanente.", "Sugiero incluir a los colegios rurales en la primera fase.", "Pido agregar un artículo de rendición de cuentas semestral."],
};
const EMOJI = ["👏", "👍", "🤔", "💬"];

type Feed = { id: number; t: string; icon: string; text: string };
type Fx = { id: number; who: string; e: string };
type Session = {
  step: number; myVote: Lean | null; simVotes: Record<string, Lean>;
  queue: string[]; speaker: string | null; speeches: Speech[];
  /** Concejales simulados que ya intervinieron y lo que dirá cada uno en lista. */
  spoken: string[]; lines: Record<string, { s: string; t: string }>;
  closed: boolean; report: boolean; enrolled: boolean;
  elapsed: number; feed: Feed[]; fx: Fx[]; scores: Record<string, number>;
  did: { speech: boolean; react: boolean; like: boolean }; bonus: boolean;
};

function newSession(r: Room): Session {
  return {
    step: r.live ? r.agenda.indexOf("Debate") : 0, myVote: null, simVotes: {},
    queue: r.bench.map((b) => b.n), speaker: null,
    speeches: r.seed.map((x) => ({ ...x, liked: false })),
    spoken: r.seed.map((x) => x.n), lines: Object.fromEntries(r.bench.map((b) => [b.n, { s: b.s, t: b.t }])),
    closed: false, report: false, enrolled: false, elapsed: 0,
    feed: r.live ? [{ id: -1, t: "00:00", icon: "💬", text: "Se abre el debate del proyecto" }, { id: -2, t: "00:00", icon: "🔔", text: `Sesión instalada con quórum: ${r.members} asistentes` }] : [],
    fx: [], scores: Object.fromEntries(r.seed.map((x) => [x.n, 60 + x.likes * 5])),
    did: { speech: false, react: false, like: false }, bonus: false,
  };
}

function fmt(s: number) { return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`; }

const hudBtn = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-navy-foreground/25 bg-navy-foreground/10 px-3 py-2 text-sm font-semibold transition hover:bg-navy-foreground/20 disabled:cursor-not-allowed disabled:opacity-50";

function Avatar({ name, label, ring, fill, speaking, hand, fx, selected, onClick, className, textCls, style }: {
  name: string; label: string; ring: string; fill: string; speaking: boolean; hand: boolean; fx: Fx[]; selected: boolean;
  onClick: () => void; className: string; textCls: string; style: CSSProperties;
}) {
  return (
    <button type="button" onClick={onClick} style={style} aria-label={label} title={label} aria-pressed={selected}
      className={`grid aspect-square place-items-center rounded-full border-2 font-bold transition hover:z-10 hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold ${ring} ${fill} ${selected ? "z-10 ring-2 ring-navy-foreground" : ""} ${speaking ? "z-10 shadow-[0_0_0_4px_color-mix(in_oklab,var(--gold)_45%,transparent)]" : ""} ${className}`}>
      {speaking && <span className="absolute -inset-1 animate-ping rounded-full border-2 border-gold" />}
      <span className={textCls}>{name === "Tú" ? "TÚ" : initials(name)}</span>
      {hand && <span className={`absolute -right-[18%] -top-[22%] ${textCls}`}>✋</span>}
      {fx.map((f) => <span key={f.id} className="pointer-events-none absolute left-1/2 top-0 animate-rise text-base">{f.e}</span>)}
    </button>
  );
}

function Congreso() {
  const app = useApp();
  const rooms = app.council.rooms;
  const memberships = app.council.memberships;
  const setCouncil = (fn: (c: CouncilState) => Partial<CouncilState>) => app.set((st) => ({ council: { ...st.council, ...fn(st.council) } }));
  const setMemberships = (fn: (all: Record<string, Membership>) => Record<string, Membership>) => setCouncil((c) => ({ memberships: fn(c.memberships) }));
  const [roomId, setRoomId] = useState(rooms[0]!.id);
  const [entered, setEntered] = useState(false);
  // Ancho extra que pide la videollamada: la sala se recoge esa cantidad para que no se crucen.
  const [videoExtra, setVideoExtra] = useState(0);
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const setSearch = (next: LobbySearch, replace = false) => navigate({ to: ".", replace, search: (prev) => cleanSearch({ ...prev, ...next }) });
  const room = rooms.find((r) => r.id === roomId) ?? rooms[0]!;
  const roster = useMemo(() => buildRoster([...room.seed, ...room.bench], room.members, room.bill, Number(room.id.slice(1)) - 1), [room]);
  // La simulación de cada sala se crea la primera vez que se usa (también en salas nuevas).
  const [sessions, setSessions] = useState<Record<string, Session>>({});
  const fresh = useMemo(() => newSession(room), [room]);
  const s = sessions[roomId] ?? fresh;
  const sRef = useRef(s);
  useEffect(() => { sRef.current = s; });
  const idRef = useRef(0);
  const patch = (p: Partial<Session> | ((cur: Session) => Partial<Session>)) => setSessions((all) => {
    const cur = all[roomId] ?? fresh;
    return { ...all, [roomId]: { ...cur, ...(typeof p === "function" ? p(cur) : p) } };
  });
  const feedOf = (cur: Session, icon: string, text: string): Feed[] => [{ id: ++idRef.current, t: fmt(cur.elapsed), icon, text }, ...cur.feed].slice(0, 40);

  const [role, setRole] = useState<CouncilRole>("Concejal");
  const can = councilCan(role);
  const [text, setText] = useState("");
  const [report, setReport] = useState("");
  const [stance, setStance] = useState("A favor");
  const [time, setTime] = useState(room.speakSecs);
  const [running, setRunning] = useState(false);
  const [paused, setPaused] = useState(false);
  const [sel, setSel] = useState<string | null>(null);
  const [side, setSide] = useState("vivo");
  const [doc, setDoc] = useState("ficha");
  const [roleOpen, setRoleOpen] = useState(false);
  const [xp, setXp] = useState(0);
  const [rewarded, setRewarded] = useState<string[]>([]);

  const debateIdx = room.agenda.indexOf("Debate");
  const voteIdx = room.agenda.indexOf("Votación");
  const closeIdx = room.agenda.length - 1;
  const active = entered && room.live && !s.closed;
  const inDebate = active && s.step === debateIdx;
  const inVote = active && s.step === voteIdx;
  const myTurn = s.speaker === "Tú";
  const showVotes = entered && room.live && s.step >= voteIdx;

  // Asistentes: si asumes un rol de la mesa, ocupas el puesto de quien lo tenía.
  const present = useMemo(() => roster.filter((p) => p.role === "Concejal" || p.role !== role), [roster, role]);
  const curules = useMemo(() => roster.filter((p) => p.role === "Concejal"), [roster]);
  const simVoters = useMemo(() => present.filter((p) => councilCan(p.role).vote), [present]);
  const layout = useMemo(() => hemicycle(curules.length + 1), [curules.length]);
  const mySeat = Math.floor(curules.length / 2);

  const votes = { yes: 0, no: 0, abstain: 0 };
  for (const p of simVoters) { const v = s.simVotes[p.n]; if (v) votes[v]++; }
  if (s.myVote) votes[s.myVote]++;
  const castCount = votes.yes + votes.no + votes.abstain;
  const voters = Math.max(castCount, simVoters.length + (can.vote ? 1 : 0));
  const pendingSim = simVoters.filter((p) => !s.simVotes[p.n]).length;
  const approved = votes.yes > votes.no;

  const gain = (n: number, msg: string) => { setXp((x) => x + n); app.gain(n, msg); };

  const enterRoom = (id: string) => {
    const r = rooms.find((x) => x.id === id);
    const m = memberships[id];
    if (!r || !m || !canEnterRoom(m)) { toast.error("Necesitas el ingreso aprobado para entrar a esta sala."); return; }
    setRoomId(id); setRole(m.role); setEntered(true); setPaused(!r.live);
    setRunning(false); setTime(r.speakSecs); setText(""); setReport(""); setSel(null);
    if (!r.live) setSessions((all) => ({ ...all, [id]: { ...(all[id] ?? newSession(r)), enrolled: true } }));
    toast.success(r.live ? `Entras a ${r.name} como ${m.role}` : `Recorres ${r.name}. La sesión aún no inicia.`);
  };

  const requestRoom = (id: string, wanted: CouncilRole, note: string) => {
    const r = rooms.find((x) => x.id === id);
    if (!r) return;
    const res = requestJoin(r, memberships[id], { role: wanted, read: true, note });
    if (!res.ok) { toast.error(res.error); return; }
    setMemberships((all) => ({ ...all, [id]: res.membership }));
    if (res.membership.status === "miembro") {
      app.note(`Te uniste a ${r.name} como ${wanted}`);
      toast.success(`Ya haces parte de ${r.name} como ${wanted}`);
    } else {
      setCouncil((c) => ({ requests: [...c.requests, { id: `own-${id}`, roomId: id, n: app.profile.name, role: wanted, note, own: true }] }));
      app.note(`Solicitud enviada a ${r.name} (${r.code}) como ${wanted}`);
      toast(`Solicitud enviada. ${r.admins[0]?.n ?? "El administrador"} la revisará.`);
    }
  };

  const leaveRoom = (id: string) => {
    const r = rooms.find((x) => x.id === id);
    const m = memberships[id];
    if (!r || !m) return;
    setCouncil((c) => ({ memberships: Object.fromEntries(Object.entries(c.memberships).filter(([key]) => key !== id)), requests: c.requests.filter((q) => !(q.own && q.roomId === id)) }));
    toast(m.status === "pendiente" ? `Solicitud a ${r.name} cancelada` : `Te retiraste de ${r.name}`);
  };

  const backToLobby = () => { setEntered(false); setPaused(true); setRunning(false); setSel(null); };

  // Quien prefiere menos movimiento entra con la sala en pausa.
  useEffect(() => { if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) setPaused(true); }, []);

  // Reloj de la sesión
  useEffect(() => {
    if (!active || paused) return;
    const t = setInterval(() => patch((c) => ({ elapsed: c.elapsed + 1 })), 1000);
    return () => clearInterval(t);
  }, [active, paused, roomId]); // eslint-disable-line react-hooks/exhaustive-deps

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
    patch((c) => ({ speaker: null, feed: feedOf(c, "⏰", "Se agotó el tiempo del uso de la palabra") }));
  }, [time, running]); // eslint-disable-line react-hooks/exhaustive-deps

  const grant = () => {
    const next = s.queue[0];
    if (!next) return;
    const line = s.lines[next];
    patch((c) => ({
      queue: c.queue.filter((q) => q !== next), speaker: next,
      speeches: line && next !== "Tú" ? [{ n: next, ...line, likes: 0, liked: false }, ...c.speeches] : c.speeches,
      spoken: next === "Tú" ? c.spoken : [...c.spoken, next],
      scores: next === "Tú" ? c.scores : { ...c.scores, [next]: (c.scores[next] ?? 0) + 60 },
      feed: feedOf(c, "🎤", next === "Tú" ? "La presidencia te da la palabra" : `La presidencia da la palabra a ${next}`),
    }));
    setTime(room.speakSecs); setRunning(true);
    if (next === "Tú") toast("🎤 Tienes la palabra. Escribe tu intervención.");
  };

  // Si no presides, la mesa directiva (simulada) va dando la palabra en el orden de la lista.
  useEffect(() => {
    if (!inDebate || paused || can.moderate || s.speaker || s.queue.length === 0) return;
    const t = setTimeout(grant, 2000);
    return () => clearTimeout(t);
  }, [inDebate, paused, can.moderate, s.speaker, s.queue]); // eslint-disable-line react-hooks/exhaustive-deps

  // Los concejales simulados terminan su intervención y ceden la palabra.
  useEffect(() => {
    const sp = s.speaker;
    if (!active || !sp || sp === "Tú" || !running) return;
    const t = setTimeout(() => {
      patch((c) => ({ speaker: null, feed: feedOf(c, "✅", `${sp} terminó su intervención`) }));
      setRunning(false); setTime(room.speakSecs);
    }, 7000);
    return () => clearTimeout(t);
  }, [active, s.speaker, running, roomId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Vida de la sala: otros concejales piden la palabra y reaccionan.
  useEffect(() => {
    if (!inDebate || paused) return;
    const maxSpeakers = room.seed.length + room.bench.length + 4;
    const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)];
    const t = setInterval(() => {
      const cur = sRef.current;
      const free = present.filter((p) => councilCan(p.role).speak && !cur.spoken.includes(p.n) && !cur.queue.includes(p.n) && cur.speaker !== p.n);
      const asker = Math.random() < 0.4 && cur.queue.length < 3 && cur.spoken.length < maxSpeakers ? pick(free) : undefined;
      if (asker) {
        const line = { s: STANCE[asker.lean], t: pick(LINES[asker.lean]) ?? "" };
        patch((c) => c.queue.includes(asker.n) ? {} : { queue: [...c.queue, asker.n], lines: { ...c.lines, [asker.n]: line }, feed: feedOf(c, "✋", `${asker.n} pidió la palabra`) });
        return;
      }
      const p = pick(present), e = pick(EMOJI);
      if (!p || !e) return;
      const id = ++idRef.current;
      patch((c) => ({
        fx: [...c.fx, { id, who: p.n, e }].slice(-10),
        ...(c.speaker && c.speaker !== p.n ? { feed: feedOf(c, e, `${p.n} reaccionó a ${c.speaker === "Tú" ? "tu intervención" : `la intervención de ${c.speaker}`}`) } : {}),
      }));
    }, 3500);
    return () => clearInterval(t);
  }, [inDebate, paused, roomId, present]); // eslint-disable-line react-hooks/exhaustive-deps

  // Votación nominal: los concejales simulados votan uno a uno.
  useEffect(() => {
    if (!inVote || paused) return;
    const t = setInterval(() => {
      const left = simVoters.filter((p) => !sRef.current.simVotes[p.n]);
      const p = left[Math.floor(Math.random() * left.length)];
      if (!p) return;
      patch((c) => c.simVotes[p.n] ? {} : { simVotes: { ...c.simVotes, [p.n]: p.lean }, feed: feedOf(c, "🗳️", `${p.n} votó: ${VOTE[p.lean].label}`) });
    }, 700);
    return () => clearInterval(t);
  }, [inVote, paused, roomId, simVoters]); // eslint-disable-line react-hooks/exhaustive-deps

  const askFloor = () => {
    if (!can.speak) { toast.info(`Como ${role} no intervienes en el debate.`); return; }
    if (!inDebate) { toast.info("La palabra se pide durante el punto de Debate."); return; }
    if (myTurn || s.queue.includes("Tú")) return;
    patch((c) => ({ queue: [...c.queue, "Tú"], feed: feedOf(c, "✋", "Pediste la palabra") }));
    toast(can.moderate ? "Te inscribiste en la lista de oradores" : "Solicitud enviada a la presidencia");
  };

  const speak = () => {
    if (!myTurn) { toast.error("Pide la palabra y espera tu turno para intervenir"); return; }
    if (text.trim().length < 15) { toast.error("Tu argumento debe tener al menos 15 caracteres"); return; }
    const mine = { n: "Tú", s: stance, t: text.trim(), likes: 0, liked: false };
    patch((c) => ({ speeches: [mine, ...c.speeches], speaker: null, did: { ...c.did, speech: true }, feed: feedOf(c, "🎤", `Interviniste: ${stance}`) }));
    setText(""); setRunning(false); setTime(room.speakSecs);
    gain(60, "Intervención registrada");
  };

  const react = (e: string, to?: Person) => {
    if (!active) return;
    const id = ++idRef.current;
    patch((c) => ({
      fx: [...c.fx, { id, who: to ? to.n : "Tú", e }].slice(-10), did: { ...c.did, react: true },
      scores: to ? { ...c.scores, [to.n]: (c.scores[to.n] ?? 0) + 5 } : c.scores,
      feed: feedOf(c, e, to ? `Aplaudiste a ${to.n}` : c.speaker && c.speaker !== "Tú" ? `Reaccionaste a la intervención de ${c.speaker}` : "Reaccionaste en la sala"),
    }));
  };

  const close = (extra: Partial<Session> = {}) => {
    patch((c) => {
      const simVotes: Record<string, Lean> = { ...Object.fromEntries(simVoters.map((v) => [v.n, v.lean])), ...c.simVotes };
      const mine = extra.myVote ?? c.myVote;
      const yes = simVoters.filter((v) => simVotes[v.n] === "yes").length + (mine === "yes" ? 1 : 0);
      const no = simVoters.filter((v) => simVotes[v.n] === "no").length + (mine === "no" ? 1 : 0);
      return { ...extra, simVotes, step: closeIdx, closed: true, speaker: null, queue: [], feed: feedOf(c, "🔨", `Se levanta la sesión: proyecto ${yes > no ? "aprobado" : "negado"} (${yes} a ${no})`) };
    });
    setRunning(false);
    if (!rewarded.includes(roomId)) { setRewarded([...rewarded, roomId]); gain(room.xp, `Sesión completada: ${room.name}`); }
  };

  const openVote = (msg: string) => {
    patch((c) => ({ step: voteIdx, speaker: null, queue: [], feed: feedOf(c, "🗳️", msg) }));
    setDoc("votacion");
    setRunning(false); setTime(room.speakSecs);
  };

  const advance = () => {
    if (s.step + 1 >= closeIdx) { close(); return; }
    const next = room.agenda[s.step + 1] ?? "";
    gain(20, `Punto evacuado: ${room.agenda[s.step]}`);
    if (s.step + 1 === voteIdx) { openVote("Se cierra el debate y se abre la votación nominal"); return; }
    patch((c) => ({ step: c.step + 1, speaker: null, feed: feedOf(c, "📜", `Se pasa al punto: ${next}`) }));
    setRunning(false);
  };

  const cast = (k: Lean) => {
    if (s.myVote || !inVote || !can.vote) return;
    patch((c) => ({ myVote: k, feed: feedOf(c, "🗳️", `Votaste: ${VOTE[k].label}`) }));
    gain(40, `Voto registrado: ${VOTE[k].label}`);
  };

  // Cuando todos votaron, la mesa (simulada) cierra la sesión; si llevas el orden del día, la cierras tú.
  useEffect(() => {
    if (!inVote || can.agenda || pendingSim > 0 || (can.vote && !s.myVote)) return;
    const t = setTimeout(() => close(), 1500);
    return () => clearTimeout(t);
  }, [inVote, can.agenda, can.vote, pendingSim, s.myVote]); // eslint-disable-line react-hooks/exhaustive-deps

  const sendReport = () => {
    if (report.trim().length < 30) { toast.error("Escribe al menos 30 caracteres"); return; }
    patch({ report: true }); setReport("");
    gain(50, role === "Secretario/a" ? "Acta de la sesión entregada" : "Informe de veeduría entregado");
  };

  // Misiones de la sesión
  const missions = [
    ...(can.speak ? [{ l: "Interviene con un argumento", d: s.did.speech }] : []),
    { l: "Reacciona en vivo en la sala", d: s.did.react },
    { l: "Valora un buen argumento", d: s.did.like },
    ...(can.vote ? [{ l: "Emite tu voto", d: !!s.myVote }] : []),
    ...(can.report ? [{ l: role === "Secretario/a" ? "Entrega el acta" : "Entrega tu informe", d: s.report }] : []),
  ];
  const missionsDone = missions.filter((m) => m.d).length;
  const allDone = room.live && missionsDone === missions.length;
  useEffect(() => {
    if (!allDone || s.bonus) return;
    patch({ bonus: true });
    gain(30, "Misiones de la sesión completadas");
  }, [allDone, s.bonus]); // eslint-disable-line react-hooks/exhaustive-deps

  const pct = (n: number) => Math.round((n / Math.max(1, castCount)) * 100);
  const tone = time < 30 ? "text-coral" : time < 60 ? "text-warning" : "text-bright";
  const speech = s.speaker ? s.speeches.find((x) => x.n === s.speaker) : undefined;
  const selected = sel ? roster.find((p) => p.n === sel) : undefined;
  const selectedSpeech = selected ? s.speeches.find((x) => x.n === selected.n) : undefined;
  const ranking = [...Object.entries(s.scores), ["Tú", xp] as [string, number]].sort((a, b) => b[1] - a[1]);
  const top = ranking.slice(0, 5);
  if (!top.some(([n]) => n === "Tú")) top[4] = ["Tú", xp];

  const statusOf = (n: string) =>
    s.speaker === n ? "🎤 En uso de la palabra"
      : s.queue.includes(n) ? `✋ En lista de oradores (turno ${s.queue.indexOf(n) + 1})`
      : showVotes && s.simVotes[n] ? `🗳️ Votó: ${VOTE[s.simVotes[n]].label}`
      : s.spoken.includes(n) ? "✅ Ya intervino en el debate"
      : room.live ? "👀 Atento al debate" : "🪑 Curul reservada";

  const seatProps = (n: string, bancada: number) => {
    const v = n === "Tú" ? s.myVote : s.simVotes[n];
    return {
      name: n, speaking: s.speaker === n, hand: s.queue.includes(n), fx: s.fx.filter((f) => f.who === n), selected: sel === n,
      ring: n === "Tú" ? "border-gold" : BANCADAS[bancada]?.ring ?? "",
      fill: showVotes && v ? VOTE[v].fill : n === "Tú" ? "bg-gold text-navy" : "bg-navy-foreground/10 text-navy-foreground",
      onClick: () => setSel(n === "Tú" || sel === n ? null : n),
    };
  };

  if (!entered) {
    return (
      <CouncilLobby rooms={rooms} memberships={memberships} search={search} onSearch={setSearch}
        onRequest={requestRoom} onCancel={leaveRoom} onEnter={enterRoom}
        admin={<ClientOnly fallback={null}><CouncilAdmin managing={search.gestion} onManage={(id) => setSearch({ vista: "administrar", gestion: id })} onEnter={enterRoom}
          onSessionReset={(id) => setSessions((all) => Object.fromEntries(Object.entries(all).filter(([key]) => key !== id)))} /></ClientOnly>} />
    );
  }

  return (
    <div>
      <PageHeader eyebrow="Democracia en acción" title={room.name} desc={`Estás participando como ${role}. La actividad solo avanza mientras estés dentro de la sala.`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Chip tone="gold">🏆 {xp} XP en sesión</Chip>
            <GhostBtn onClick={backToLobby}>Salir a mis salas</GhostBtn>
            <GhostBtn disabled={s.closed} onClick={() => setRoleOpen(true)}>{roles.find((r) => r.k === role)?.icon} Rol: {role} · Cambiar</GhostBtn>
          </div>
        } />

      {/* Sala programada */}
      {!room.live && (
        <Panel className="mt-6 border-warning/40 bg-warning/10">
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
            <div className="min-w-0"><p className="flex items-center gap-2 font-bold"><CalendarDays className="h-4 w-4 shrink-0" />Esta sesión inicia el {room.when.toLowerCase()}</p><p className="mt-1 text-sm text-muted-foreground">Tu curul ya está reservada. Mientras tanto puedes recorrer la sala, leer la ficha y preparar tus argumentos.</p></div>
            <Chip tone="success"><CheckCircle2 className="mr-1 h-3.5 w-3.5" />Curul reservada</Chip>
          </div>
        </Panel>
      )}

      {/* Cierre */}
      {s.closed && (
        <Panel className="mt-6 border-success/40 bg-success/10">
          <p className="text-xs font-semibold uppercase tracking-widest text-success">Sesión finalizada</p>
          <h2 className="mt-1 text-xl font-bold sm:text-2xl">El proyecto fue {approved ? "aprobado" : "negado"}: {votes.yes} a favor, {votes.no} en contra, {votes.abstain} abstenciones</h2>
          <p className="mt-2 text-sm text-muted-foreground">{s.myVote ? `Tu voto: ${VOTE[s.myVote].label}. ` : can.vote ? "No votaste en esta sesión. " : ""}Ganaste {xp} XP en esta jornada.</p>
          {can.report && !s.report && (
            <div className="mt-4">
              <label className="text-sm font-semibold" htmlFor="acta">{role === "Secretario/a" ? "Redacta el acta: asistentes, decisiones y resultado" : "Informe de veeduría: ¿se respetaron las reglas y los tiempos?"}</label>
              <textarea id="acta" value={report} onChange={(e) => setReport(e.target.value)} className="mt-2 h-24 w-full rounded-xl border bg-background p-3 text-sm" placeholder="Escribe aquí (mínimo 30 caracteres)..." />
              <PrimaryBtn className="mt-2 w-full sm:w-auto" onClick={sendReport}>Entregar · +50 XP</PrimaryBtn>
            </div>
          )}
          {s.report && <p className="mt-3 text-sm font-semibold text-success">✓ Documento entregado a la mesa directiva.</p>}
          <GhostBtn className="mt-4 w-full sm:w-auto" onClick={() => { setSessions({ ...sessions, [roomId]: newSession(room) }); setTime(room.speakSecs); backToLobby(); }}><RotateCcw className="h-4 w-4" />Volver a mis salas</GhostBtn>
        </Panel>
      )}

      <div data-video-bounds style={{ "--video-extra": `${videoExtra}px` } as CSSProperties} className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_calc((100%_-_3rem)/3_+_var(--video-extra))]">
        <div className="min-w-0 space-y-4">
          {/* Sala */}
          <section aria-label={`Sala: ${room.name}`} className="bg-chamber overflow-hidden rounded-2xl p-3 text-navy-foreground shadow-lift sm:p-5">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 text-xs">
              <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5">
                <span className={`rounded-full px-2.5 py-1 font-bold text-navy ${s.closed ? "bg-success" : room.live ? "bg-coral" : "bg-gold"}`}>{s.closed ? "✓ FINALIZADA" : room.live ? "● EN VIVO" : "PROGRAMADA"}</span>
                <span className="font-semibold tabular-nums" aria-label="Tiempo de sesión">⏱ {fmt(s.elapsed)}</span>
                <span className="min-w-0 truncate font-semibold">Punto {s.step + 1}/{room.agenda.length} · {room.agenda[s.step]}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="flex items-center gap-1 font-semibold"><Users className="h-3.5 w-3.5" />{room.members}</span>
                {active && (
                  <button type="button" onClick={() => setPaused(!paused)} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-navy-foreground/25 px-2.5 font-semibold hover:bg-navy-foreground/10">
                    {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}{paused ? "Reanudar sala" : "Pausar sala"}
                  </button>
                )}
              </div>
            </div>

            {/* Hemiciclo */}
            <div className="@container relative mx-auto mt-4 aspect-[100/56] w-full max-w-3xl">
              {[92, 64, 36].map((w) => <div key={w} className="pointer-events-none absolute bottom-[10%] left-1/2 aspect-[2/1] -translate-x-1/2 rounded-t-full border border-b-0 border-navy-foreground/10" style={{ width: `${w}%` }} />)}
              {layout.seats.map((pos, i) => {
                const person = i === mySeat ? undefined : curules[i < mySeat ? i : i - 1];
                const style = { left: `${pos.x}%`, top: `${pos.y}%`, width: `${layout.size}%` };
                const cls = "absolute -translate-x-1/2 -translate-y-1/2";
                const txt = "text-[length:max(8px,2.5cqw)] leading-none";
                if (person) return <Avatar key={i} {...seatProps(person.n, person.bancada)} label={`${person.n} · Bancada ${BANCADAS[person.bancada]?.name}`} className={cls} textCls={txt} style={style} />;
                if (role === "Concejal") return <Avatar key={i} {...seatProps("Tú", 0)} label="Tu curul" className={cls} textCls={txt} style={style} />;
                return <div key={i} title="Tu curul (vacía mientras estás en la mesa)" style={style} className={`${cls} aspect-square rounded-full border-2 border-dashed border-navy-foreground/30`} />;
              })}
              {/* Cronómetro central */}
              <div className={`absolute left-1/2 top-[97%] grid aspect-square w-[18%] -translate-x-1/2 -translate-y-full place-items-center ${tone}`} role="timer" aria-label={`Uso de la palabra: ${fmt(time)}`}>
                <svg viewBox="0 0 36 36" className="absolute inset-0 -rotate-90">
                  <circle cx="18" cy="18" r="16" fill="none" stroke="currentColor" strokeOpacity="0.2" strokeWidth="2.5" />
                  <circle cx="18" cy="18" r="16" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeDasharray={`${(time / room.speakSecs) * 100.5} 100.5`} className="transition-all duration-700" />
                </svg>
                <div className="text-center leading-none">
                  <Mic className="mx-auto h-[3cqw] w-[3cqw]" />
                  <p className="mt-[0.6cqw] font-display text-[length:max(10px,3.4cqw)] font-bold tabular-nums">{fmt(time)}</p>
                </div>
              </div>
            </div>

            {/* Mesa directiva */}
            <div className="mt-3 grid grid-cols-4 gap-1.5 rounded-xl bg-navy-foreground/5 p-2 sm:gap-2">
              {MESA_ROLES.map((mr) => {
                const meta = roles.find((r) => r.k === mr);
                const person = roster.find((p) => p.role === mr);
                const mine = role === mr;
                const n = mine ? "Tú" : person?.n ?? "";
                return (
                  <div key={mr} className="flex min-w-0 flex-col items-center text-center">
                    <Avatar {...seatProps(n, person?.bancada ?? 0)} label={`${mr}: ${mine ? "tú" : n}`} className="relative w-9 sm:w-11" textCls="text-[10px] leading-none sm:text-xs" style={{}} />
                    <p className="mt-1 w-full truncate text-[10px] font-semibold sm:text-xs">{meta?.icon} {mr.replace(" ciudadano", "")}</p>
                    <p className="w-full truncate text-[10px] opacity-70">{mine ? "Tú" : n}</p>
                  </div>
                );
              })}
            </div>

            {/* Lo que pasa ahora */}
            <div className="mt-3 min-h-[4.5rem] rounded-xl bg-navy-foreground/10 p-3 text-sm" aria-live="polite">
              {s.closed ? <p className="font-semibold">🔨 Sesión levantada · Proyecto {approved ? "aprobado" : "negado"} con {votes.yes} votos a favor y {votes.no} en contra.</p>
                : !room.live ? <p className="font-semibold">🪑 Sala en espera · Las curules ya están asignadas. Toca cualquier asistente para conocerlo.</p>
                : s.speaker ? (
                  <>
                    <p className="flex flex-wrap items-center gap-2 font-semibold"><Mic className="h-4 w-4 shrink-0 text-gold" />{myTurn ? "Tienes la palabra" : s.speaker}{speech && !myTurn && <span className="rounded-full bg-navy-foreground/15 px-2 py-0.5 text-xs">{speech.s}</span>}</p>
                    <p className="mt-1 opacity-90">{myTurn ? "Escribe tu argumento abajo antes de que se agote el tiempo." : speech ? `«${speech.t}»` : "Está interviniendo."}</p>
                  </>
                ) : inVote ? (
                  <>
                    <p className="font-semibold">🗳️ Votación nominal en curso · {castCount} de {voters} votos</p>
                    <div className="mt-2 flex h-2.5 overflow-hidden rounded-full bg-navy-foreground/15">
                      {(["yes", "no", "abstain"] as const).map((k) => <div key={k} className={`${VOTE[k].bar} transition-all duration-500`} style={{ width: `${(votes[k] / Math.max(1, voters)) * 100}%` }} />)}
                    </div>
                  </>
                ) : inDebate ? <p className="font-semibold">💬 Debate abierto · {s.queue.length ? `Sigue en la lista: ${s.queue[0]}${s.queue.length > 1 ? ` (+${s.queue.length - 1} en «Turnos»)` : ""}` : "Nadie ha pedido la palabra. ¡Es tu momento!"}</p>
                : <p className="font-semibold">📜 {room.agenda[s.step]} en curso</p>}
            </div>

            {/* Tu intervención: aparece cuando tienes la palabra */}
            {myTurn && active && (
              <div className="mt-3 flex flex-col gap-2 rounded-xl border border-gold/60 bg-navy-foreground/10 p-3 sm:flex-row">
                <select aria-label="Postura" value={stance} onChange={(e) => setStance(e.target.value)} className="min-h-11 rounded-xl border bg-background px-3 py-2.5 text-sm text-foreground">
                  <option>A favor</option><option>En contra</option><option>Propuesta</option>
                </select>
                <input aria-label="Tu argumento" value={text} onChange={(e) => setText(e.target.value)} placeholder="Escribe tu argumento..." className="min-h-11 min-w-0 flex-1 rounded-xl border bg-background px-3 py-2.5 text-sm text-foreground" />
                <PrimaryBtn onClick={speak}>Intervenir</PrimaryBtn>
              </div>
            )}

            {/* Tu voto: aparece cuando se abre la votación */}
            {inVote && can.vote && !s.myVote && (
              <div className="mt-3 grid gap-2 rounded-xl border border-gold/60 bg-navy-foreground/10 p-3 sm:grid-cols-3" role="group" aria-label="Emite tu voto">
                <button type="button" className={`${hudBtn} bg-success text-navy hover:bg-success/90`} onClick={() => cast("yes")}>Votar a favor</button>
                <button type="button" className={`${hudBtn} bg-coral text-navy hover:bg-coral/90`} onClick={() => cast("no")}>En contra</button>
                <button type="button" className={hudBtn} onClick={() => cast("abstain")}>Abstenerme</button>
              </div>
            )}

            {/* Acciones */}
            {active && (
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" className={`${hudBtn} grow sm:grow-0`} disabled={!inDebate || !can.speak || myTurn || s.queue.includes("Tú")} onClick={askFloor}><Hand className="h-4 w-4" />{myTurn ? "Tienes la palabra" : s.queue.includes("Tú") ? "En lista de espera" : "Pedir la palabra"}</button>
                {can.moderate && inDebate && s.queue.length > 0 && (
                  <button type="button" className={`${hudBtn} min-w-0 grow sm:grow-0`} onClick={grant}><Gavel className="h-4 w-4 shrink-0" /><span className="min-w-0 truncate">Dar la palabra a {s.queue[0]}</span></button>
                )}
                {(can.moderate || myTurn) && (
                  <>
                    <button type="button" className={hudBtn} onClick={() => setRunning(!running)}>{running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}{running ? "Pausar" : "Iniciar"}</button>
                    <button type="button" className={hudBtn} aria-label="Reiniciar cronómetro" onClick={() => { setRunning(false); setTime(room.speakSecs); }}><RotateCcw className="h-4 w-4" /></button>
                  </>
                )}
                <div className="ml-auto flex gap-2" role="group" aria-label="Reaccionar">
                  {EMOJI.slice(0, 3).map((e) => <button key={e} type="button" className={`${hudBtn} px-3 text-base`} aria-label={`Reaccionar ${e}`} onClick={() => react(e)}>{e}</button>)}
                </div>
              </div>
            )}

            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] opacity-80">
              {BANCADAS.map((b) => <span key={b.name} className="flex items-center gap-1.5"><span className={`h-2 w-2 rounded-full ${b.dot}`} />{b.name}</span>)}
              <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-gold" />Tú</span>
              {showVotes && (["yes", "no", "abstain"] as const).map((k) => <span key={k} className="flex items-center gap-1.5"><span className={`h-2 w-2 rounded-sm ${VOTE[k].bar}`} />{VOTE[k].label}</span>)}
            </div>
            {active && <p className="mt-2 text-xs opacity-80">{!can.speak ? `Como ${role} no intervienes en el debate: observa, reacciona y prepara tu ${role === "Secretario/a" ? "acta" : "informe"}.` : "Toca a cualquier asistente para ver su ficha."}</p>}
          </section>
        </div>

        {/* Panel lateral por pestañas y videollamada */}
        <div className="min-w-0 space-y-4 self-start">
        <Panel className="min-w-0">
          <Tabs value={side} onValueChange={setSide}>
            <TabsList className="grid h-auto w-full grid-cols-3 gap-1">
              <TabsTrigger value="vivo" className="min-h-9 px-1 text-xs">En vivo</TabsTrigger>
              <TabsTrigger value="turnos" className="min-h-9 px-1 text-xs">Turnos{s.queue.length > 0 ? ` (${s.queue.length})` : ""}</TabsTrigger>
              <TabsTrigger value="agenda" className="min-h-9 px-1 text-xs">Agenda</TabsTrigger>
              <TabsTrigger value="misiones" className="min-h-9 px-1 text-xs">Misiones</TabsTrigger>
              <TabsTrigger value="ranking" className="min-h-9 px-1 text-xs">Ranking</TabsTrigger>
            </TabsList>

            <TabsContent value="vivo" className="mt-4">
              <h3 className="flex items-center gap-2 font-bold"><Radio className={`h-4 w-4 ${active && !paused ? "animate-pulse text-coral" : "text-muted-foreground"}`} />Actividad en vivo</h3>
              <ol role="log" aria-label="Actividad de la sala" className="mt-3 max-h-[26rem] space-y-2 overflow-y-auto pr-1 text-sm">
                {s.feed.length === 0 ? <li className="text-muted-foreground">La actividad aparecerá aquí cuando inicie la sesión.</li>
                  : s.feed.map((f) => (
                    <li key={f.id} className="grid grid-cols-[auto_auto_minmax(0,1fr)] gap-2"><span className="text-xs tabular-nums text-muted-foreground">{f.t}</span><span>{f.icon}</span><span className="min-w-0">{f.text}</span></li>
                  ))}
              </ol>
            </TabsContent>

            <TabsContent value="turnos" className="mt-4">
              <h3 className="flex items-center gap-2 font-bold"><ListOrdered className="h-4 w-4 text-primary" />Turnos de palabra</h3>
              <p className="mt-3 rounded-xl bg-accent/60 p-3 text-sm">
                <span className="block text-xs font-semibold uppercase tracking-wide text-primary">Ahora habla</span>
                <span className="mt-1 flex items-center justify-between gap-2 font-semibold"><span className="min-w-0 truncate">{s.speaker ? (myTurn ? "Tú" : s.speaker) : "Nadie tiene la palabra"}</span>{s.speaker && <span className="tabular-nums text-primary">{fmt(time)}</span>}</span>
              </p>
              <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">En lista · {s.queue.length}</p>
              <ol aria-label="Lista de oradores" className="mt-2 space-y-2 text-sm">
                {s.queue.length === 0 ? <li className="text-muted-foreground">{inDebate ? "Nadie ha pedido la palabra todavía." : "La lista se abre durante el punto de Debate."}</li>
                  : s.queue.map((q, i) => <li key={q + i} className={`grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 rounded-xl p-2.5 ${q === "Tú" ? "bg-accent font-semibold" : "bg-secondary"}`}><span className="font-bold text-primary">{i + 1}</span><span className="truncate">{q}</span><span className="text-xs text-muted-foreground">{i === 0 ? "Sigue" : `Turno ${i + 1}`}</span></li>)}
              </ol>
              {active && can.speak && <GhostBtn className="mt-4 w-full" disabled={!inDebate || myTurn || s.queue.includes("Tú")} onClick={askFloor}><Hand className="h-4 w-4" />{myTurn ? "Tienes la palabra" : s.queue.includes("Tú") ? `Estás en el turno ${s.queue.indexOf("Tú") + 1}` : "Pedir la palabra"}</GhostBtn>}
              <p className="mt-3 text-xs text-muted-foreground">Cada turno dura {fmt(room.speakSecs)}. {can.moderate ? "Como presidente/a, tú das la palabra desde la sala." : "La presidencia da la palabra en este orden."}</p>
            </TabsContent>

            <TabsContent value="agenda" className="mt-4">
              <h3 className="font-bold">Orden del día</h3>
              <ol className="mt-3 space-y-2 text-sm">
                {room.agenda.map((a, i) => (
                  <li key={a} className={`flex gap-3 rounded-lg px-2 py-1.5 ${i < s.step || s.closed ? "text-muted-foreground line-through" : i === s.step && room.live ? "bg-accent font-semibold text-primary" : ""}`}><span>{i + 1}.</span>{a}</li>
                ))}
              </ol>
              {active && can.agenda && (
                <GhostBtn className="mt-4 w-full" onClick={advance}>{s.step + 1 >= closeIdx ? "Cerrar la sesión" : `Pasar a: ${room.agenda[s.step + 1]}`}</GhostBtn>
              )}
              {inDebate && !can.agenda && (
                <GhostBtn className="mt-4 w-full" onClick={() => { const msg = can.speak ? "Moción aprobada: se cierra el debate y se abre la votación" : "La mesa cerró el debate y abrió la votación"; openVote(msg); toast(msg); }}>
                  {can.speak ? "Moción de suficiente ilustración" : "Esperar el cierre del debate"}
                </GhostBtn>
              )}
              {inVote && !can.vote && !can.agenda && <GhostBtn className="mt-4 w-full" onClick={() => close()}>Ver el resultado de la votación</GhostBtn>}
              {active && !can.agenda && <p className="mt-3 text-xs text-muted-foreground">La presidencia y la secretaría (simuladas) llevan el orden del día.</p>}

            </TabsContent>

            <TabsContent value="misiones" className="mt-4">
              <div className="flex items-center justify-between gap-2"><h3 className="flex items-center gap-2 font-bold"><Target className="h-4 w-4 text-primary" />Misiones de la sesión</h3><Chip tone={allDone ? "success" : "gold"}>{missionsDone}/{missions.length}</Chip></div>
              <ul className="mt-3 space-y-2 text-sm">
                {missions.map((m) => (
                  <li key={m.l} className={`flex items-center gap-2 ${m.d ? "text-success" : ""}`}><CheckCircle2 className={`h-4 w-4 shrink-0 ${m.d ? "" : "text-muted-foreground/40"}`} />{m.l}</li>
                ))}
              </ul>
              <p className="mt-3 text-xs text-muted-foreground">{s.bonus ? "✓ Bono de +30 XP ganado." : room.live ? "Complétalas todas y gana un bono de +30 XP." : "Se activan cuando inicie la sesión."}</p>
            </TabsContent>

            <TabsContent value="ranking" className="mt-4">
              <h3 className="flex items-center gap-2 font-bold"><Trophy className="h-4 w-4 text-gold" />Ranking en vivo</h3>
              <ol className="mt-3 space-y-2">
                {top.map(([n, p], i) => (
                  <li key={n} className={`grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 rounded-xl p-2.5 text-sm ${n === "Tú" ? "bg-accent font-semibold" : "bg-secondary"}`}><span>{["🥇", "🥈", "🥉"][i] ?? `${i + 1}.`}</span><span className="truncate">{n}</span><b>{p} pts</b></li>
                ))}
              </ol>
            </TabsContent>
          </Tabs>
        </Panel>
        <CouncilVideoDemo key={room.id} enabled={Boolean(room.video)} roomName={room.name} me={app.profile.name} people={present} speaker={s.speaker} onExtraChange={setVideoExtra} />
        </div>
      </div>

      {/* Documentos de la sesión por pestañas */}
      <Panel className="mt-6">
        <Tabs value={doc} onValueChange={setDoc}>
          <TabsList className="grid h-auto w-full grid-cols-3 sm:inline-grid sm:w-auto">
            <TabsTrigger value="ficha" className="min-h-9 px-2 text-xs sm:px-4 sm:text-sm">Ficha</TabsTrigger>
            <TabsTrigger value="intervenciones" className="min-h-9 px-2 text-xs sm:px-4 sm:text-sm">Intervenciones ({s.speeches.length})</TabsTrigger>
            <TabsTrigger value="votacion" className="min-h-9 px-2 text-xs sm:px-4 sm:text-sm">Votación</TabsTrigger>
          </TabsList>

          <TabsContent value="ficha" className="mt-5">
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
          </TabsContent>

          <TabsContent value="intervenciones" className="mt-5">
            {s.speeches.length === 0 && <p className="text-sm text-muted-foreground">Aún no hay intervenciones en esta sala.</p>}
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {s.speeches.map((x, i) => (
                <div key={x.n + x.t} className="rounded-xl bg-secondary p-4">
                  <div className="flex items-center justify-between gap-2"><p className="truncate font-semibold">{x.n}</p><Chip tone={x.s === "A favor" ? "success" : x.s === "En contra" ? "coral" : "violet"}>{x.s}</Chip></div>
                  <p className="mt-2 text-sm text-muted-foreground">"{x.t}"</p>
                  <button disabled={x.liked || x.n === "Tú"} onClick={() => patch((c) => ({ speeches: c.speeches.map((y, j) => j === i ? { ...y, likes: y.likes + 1, liked: true } : y), did: { ...c.did, like: true }, scores: { ...c.scores, [x.n]: (c.scores[x.n] ?? 0) + 5 } }))} className={`mt-3 min-h-9 text-xs font-semibold ${x.liked ? "text-success" : "text-primary"} disabled:cursor-default`}>👏 {x.likes} {x.liked ? "· valorado" : "buen argumento"}</button>
                </div>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="votacion" className="mt-5">
            <div className="flex items-center justify-between gap-2"><h3 className="font-bold">Resultado de la votación</h3>{showVotes && <span className="text-xs font-semibold text-muted-foreground">{castCount} de {voters} votos</span>}</div>
            <div className="mt-3 space-y-3">
              {(["yes", "no", "abstain"] as const).map((k) => (
                <div key={k}>
                  <div className="flex justify-between text-sm"><span>{VOTE[k].label}</span><span className="font-semibold">{votes[k]} · {pct(votes[k])}%</span></div>
                  <div className="mt-1 h-3 overflow-hidden rounded-full bg-secondary"><div className={`h-full ${VOTE[k].bar} transition-all duration-500`} style={{ width: `${pct(votes[k])}%` }} /></div>
                </div>
              ))}
            </div>
            <p className={`mt-5 text-sm ${s.myVote ? "font-semibold text-primary" : "text-muted-foreground"}`}>
              {!room.live ? "La votación se habilitará cuando inicie la sesión."
                : s.myVote ? `Tu voto: ${VOTE[s.myVote].label}${inVote && pendingSim > 0 ? ` · faltan ${pendingSim} por votar` : ""}`
                : !can.vote ? `Como ${role} no votas: tu tarea es ${role === "Secretario/a" ? "llevar el orden del día y el acta" : "observar y entregar tu informe"}.`
                : s.closed ? "La votación ya cerró."
                : !inVote ? "La votación se abre cuando el orden del día llegue al punto «Votación»."
                : "Emite tu voto con los botones de la sala."}
            </p>
          </TabsContent>
        </Tabs>
      </Panel>

      {/* Ventana: elegir rol */}
      <Dialog open={roleOpen} onOpenChange={setRoleOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto">
          <DialogHeader><DialogTitle>Elige tu rol</DialogTitle><DialogDescription>Cada rol tiene tareas distintas. Puedes cambiar a un rol con cupo mientras la sesión esté abierta.</DialogDescription></DialogHeader>
          <div className="grid gap-2 sm:grid-cols-2">
            {roleSeats(room).map((r) => (
              <button key={r.k} aria-pressed={role === r.k} disabled={r.free === 0 && r.k !== role} onClick={() => { setRoleOpen(false); if (r.k === role) return; setRole(r.k); setSel(null); setMemberships((all) => { const m = all[roomId]; return m ? { ...all, [roomId]: { ...m, role: r.k } } : all; }); patch({ queue: s.queue.filter((q) => q !== "Tú"), speaker: myTurn ? null : s.speaker }); toast(`Ahora eres ${r.k}`); }}
                className={`grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-xl border p-3 text-left transition disabled:cursor-not-allowed disabled:opacity-50 ${role === r.k ? "border-primary bg-primary text-primary-foreground" : "hover:bg-accent"}`}>
                <span className="text-2xl">{r.icon}</span>
                <span className="min-w-0"><span className="block text-sm font-semibold">{r.k}{r.free === 0 && r.k !== role ? " · Ocupado" : ""}</span><span className={`block text-xs ${role === r.k ? "opacity-80" : "text-muted-foreground"}`}>{r.d}</span></span>
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      {/* Ventana: ficha del asistente */}
      <Dialog open={!!selected} onOpenChange={(o) => { if (!o) setSel(null); }}>
        {selected && (
          <DialogContent className="max-h-[90dvh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-3"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-accent text-base font-bold text-accent-foreground">{initials(selected.n)}</span>{selected.n}</DialogTitle>
              <DialogDescription>{selected.role} · Bancada {BANCADAS[selected.bancada]?.name} · {s.scores[selected.n] ?? 0} pts</DialogDescription>
            </DialogHeader>
            <p className="text-sm">{statusOf(selected.n)}</p>
            {selectedSpeech && <p className="rounded-xl bg-secondary p-3 text-sm text-muted-foreground"><Chip tone={selectedSpeech.s === "A favor" ? "success" : selectedSpeech.s === "En contra" ? "coral" : "violet"}>{selectedSpeech.s}</Chip><span className="mt-2 block">«{selectedSpeech.t}»</span></p>}
            {active && <PrimaryBtn onClick={() => react("👏", selected)}>👏 Aplaudir a {selected.n.split(" ")[0]}</PrimaryBtn>}
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
