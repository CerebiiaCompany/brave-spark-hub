// Sala del Concejo Simulado: asistentes de muestra y geometría del hemiciclo (funciones puras).
import type { CouncilRole } from "@/lib/progress";

export type Lean = "yes" | "no" | "abstain";
export type Person = { n: string; role: CouncilRole; bancada: number; lean: Lean };
export type RoomAccess = "libre" | "aprobacion";
export type RoomSession = { label: string; when: string; state: "Realizada" | "En curso" | "Programada" };
export type CouncilRoom = {
  id: string; name: string; type: string; live: boolean; when: string; members: number; xp: number; speakSecs: number;
  /** Directorio: ID visible, territorio, forma de ingreso, cupo total, administradores, roles únicos ya ocupados y programación. */
  code: string; territory: string; access: RoomAccess; capacity: number;
  admins: { n: string; cargo: string }[]; taken: CouncilRole[]; schedule: RoomSession[];
  /** Videollamada activada por el administrador; `own` marca las salas creadas por el usuario. */
  video?: boolean; own?: boolean;
  bill: { title: string; summary: string; author: string; objective: string; duration: string; rules: string[]; yes: number; no: number; abstain: number };
  agenda: string[];
  bench: { n: string; s: string; t: string }[];
  seed: { n: string; s: string; t: string; likes: number }[];
};

export const COUNCIL_ROLE_INFO: { k: CouncilRole; d: string; icon: string }[] = [
  { k: "Concejal", d: "Presenta argumentos, escucha a las bancadas y vota.", icon: "🗳️" },
  { k: "Presidente/a", d: "Modera, concede la palabra, dirige la agenda y vota.", icon: "🔨" },
  { k: "Secretario/a", d: "Lleva el orden del día y entrega el acta; no vota.", icon: "📜" },
  { k: "Ponente", d: "Defiende el proyecto, responde al debate y vota.", icon: "🎤" },
  { k: "Veedor/a ciudadano", d: "Observa el cumplimiento de las reglas y entrega un informe.", icon: "👁️" },
];

export type Membership = { status: "pendiente" | "miembro"; role: CouncilRole; by: "admin" | "solicitud" };
export const MIN_MOTIVATION = 20;

/** Cupos por rol: los concejales ocupan las curules libres; cada rol de la mesa tiene un solo puesto. */
export function roleSeats(room: Pick<CouncilRoom, "capacity" | "members" | "taken">) {
  return COUNCIL_ROLE_INFO.map((info) => ({
    ...info,
    free: info.k === "Concejal" ? Math.max(0, room.capacity - room.members) : room.taken.includes(info.k) ? 0 : 1,
  }));
}

export function freeSeats(room: Pick<CouncilRoom, "capacity" | "members" | "taken">) {
  return roleSeats(room).reduce((sum, seat) => sum + seat.free, 0);
}

/** Solicitud de ingreso: exige leer la ficha y un rol con cupo; las salas con aprobación piden motivación y quedan en revisión. */
export function requestJoin(
  room: Pick<CouncilRoom, "capacity" | "members" | "taken" | "access">,
  current: Membership | undefined,
  input: { role: CouncilRole | null; read: boolean; note: string },
): { ok: true; membership: Membership } | { ok: false; error: string } {
  if (current) return { ok: false, error: current.status === "miembro" ? "Ya haces parte de esta sala." : "Ya tienes una solicitud en revisión." };
  if (freeSeats(room) === 0) return { ok: false, error: "Esta sala no tiene cupos disponibles." };
  if (!input.role) return { ok: false, error: "Elige un rol disponible." };
  if (!roleSeats(room).some((seat) => seat.k === input.role && seat.free > 0)) return { ok: false, error: "Ese rol ya está ocupado en esta sala." };
  if (!input.read) return { ok: false, error: "Confirma que leíste la ficha de la actividad." };
  if (room.access === "aprobacion" && input.note.trim().length < MIN_MOTIVATION) return { ok: false, error: `Cuéntale al administrador por qué quieres participar (mínimo ${MIN_MOTIVATION} caracteres).` };
  return { ok: true, membership: { status: room.access === "libre" ? "miembro" : "pendiente", role: input.role, by: "solicitud" } };
}

/** Solo se entra a la sala simulada con el ingreso asignado o aprobado. */
export function canEnterRoom(membership: Membership | undefined) {
  return membership?.status === "miembro";
}

/** Próxima sesión pendiente de la programación (o la última si todas se realizaron). */
export function nextSession(room: Pick<CouncilRoom, "schedule">) {
  return room.schedule.find((item) => item.state !== "Realizada") ?? room.schedule[room.schedule.length - 1];
}

export const BANCADAS = [
  { name: "Juvenil Norte", ring: "border-bright", dot: "bg-bright" },
  { name: "Territorio", ring: "border-violet", dot: "bg-violet" },
  { name: "Frontera", ring: "border-gold", dot: "bg-gold" },
  { name: "Independientes", ring: "border-navy-foreground/60", dot: "bg-navy-foreground/60" },
] as const;

export const MESA_ROLES: CouncilRole[] = ["Presidente/a", "Secretario/a", "Ponente", "Veedor/a ciudadano"];

const FIRST = ["Daniela", "Mateo", "Sofía", "Sebastián", "Isabella", "Nicolás", "Mariana", "Felipe", "Gabriela", "Tomás", "Paula", "Esteban", "Natalia", "Julián"];
const LAST = ["Castro", "Vargas", "Ortiz", "Suárez", "Gómez", "Rincón", "Parra", "Lozano", "Jaimes", "Contreras", "Villamizar", "Duarte", "Carrillo"];

/** Asistentes simulados de una sala (todos menos el usuario): concejales por bancada y la mesa directiva. */
export function buildRoster(named: { n: string; s: string }[], members: number, ratio: { yes: number; no: number; abstain: number }, salt: number): Person[] {
  const names: string[] = [];
  const stance = new Map<string, string>();
  for (const p of named) {
    if (!names.includes(p.n)) names.push(p.n);
    if (!stance.has(p.n)) stance.set(p.n, p.s);
  }
  for (let i = 0; names.length < members - 1 && i < 500; i++) {
    const nm = `${FIRST[(i + salt * 3) % FIRST.length]} ${LAST[(i * 5 + salt) % LAST.length]}`;
    if (!names.includes(nm)) names.push(nm);
  }
  const total = names.length;
  const council = Math.max(0, total - MESA_ROLES.length);
  const r = ratio.yes + ratio.no + ratio.abstain > 0 ? ratio : { yes: 6, no: 3, abstain: 1 };
  const sum = r.yes + r.no + r.abstain;
  return names.map((n, i) => {
    const role: CouncilRole = i < council ? "Concejal" : MESA_ROLES[i - council] ?? "Concejal";
    const f = council > 0 ? i / council : 0;
    const bancada = role !== "Concejal" ? (i - council) % BANCADAS.length : f < 0.35 ? 0 : f < 0.65 ? 1 : f < 0.85 ? 2 : 3;
    const st = stance.get(n);
    const p = (((i * 7) % total) + 0.5) / total;
    const lean: Lean = st ? (st === "En contra" ? "no" : "yes") : p < r.yes / sum ? "yes" : p < (r.yes + r.no) / sum ? "no" : "abstain";
    return { n, role, bancada, lean };
  });
}

/** Posiciones (en % del contenedor) de n curules en semicírculo, ordenadas de izquierda a derecha. */
export function hemicycle(n: number) {
  const rows = n <= 10 ? 2 : n <= 30 ? 3 : 4;
  const radii = Array.from({ length: rows }, (_, i) => 0.46 + (i * 0.54) / (rows - 1));
  const sum = radii.reduce((a, b) => a + b, 0);
  const counts = radii.map((r) => Math.floor((n * r) / sum));
  let left = n - counts.reduce((a, b) => a + b, 0);
  for (let i = rows - 1; left > 0; i = (i - 1 + rows) % rows) { counts[i] = (counts[i] ?? 0) + 1; left--; }
  const seats: { a: number; x: number; y: number }[] = [];
  radii.forEach((r, i) => {
    const k = counts[i] ?? 0;
    for (let j = 0; j < k; j++) {
      const a = Math.PI * (1 - (j + 0.5) / k);
      seats.push({ a, x: 50 + Math.cos(a) * r * 45, y: 90 - Math.sin(a) * r * 82 });
    }
  });
  seats.sort((p, q) => q.a - p.a);
  return { size: rows === 2 ? 10 : rows === 3 ? 8.5 : 7, seats };
}

// ---------- Administración de salas ----------

export type JoinRequest = { id: string; roomId: string; n: string; role: CouncilRole; note: string; own?: boolean };
export type RoomDraft = {
  name: string; type: string; territory: string; access: RoomAccess; capacity: number;
  title: string; summary: string; objective: string; sessionLabel: string; when: string;
  speakMin: number; xp: number; video: boolean;
};
export const ROOM_TYPES = ["Concejo municipal", "Comisión de gobierno", "Congreso simulado", "Asamblea departamental", "Cabildo abierto"];
export const MIN_CAPACITY = 5;
export const MAX_CAPACITY = 60;
const DEFAULT_AGENDA = ["Llamado a lista", "Lectura del proyecto", "Debate", "Votación", "Cierre"];

/** Motivos por los que una sala no puede guardarse (vacío = válida). El cupo nunca baja de los asistentes actuales. */
export function roomDraftIssues(d: RoomDraft, currentMembers = 0) {
  const issues: string[] = [];
  if (d.name.trim().length < 4) issues.push("Escribe el nombre de la sala (mínimo 4 caracteres).");
  if (d.territory.trim().length < 3) issues.push("Indica el territorio de la sala.");
  if (!Number.isInteger(d.capacity) || d.capacity < MIN_CAPACITY || d.capacity > MAX_CAPACITY) issues.push(`El cupo debe estar entre ${MIN_CAPACITY} y ${MAX_CAPACITY} curules.`);
  else if (d.capacity < currentMembers) issues.push(`El cupo no puede ser menor que los ${currentMembers} asistentes actuales.`);
  if (d.title.trim().length < 8) issues.push("Escribe el proyecto que se va a debatir (mínimo 8 caracteres).");
  if (d.objective.trim().length < 8) issues.push("Describe el objetivo de la actividad.");
  if (d.when.trim().length < 3) issues.push("Indica la fecha y hora de la primera sesión.");
  if (!(d.speakMin >= 1 && d.speakMin <= 10)) issues.push("El turno de palabra debe durar entre 1 y 10 minutos.");
  return issues;
}

/** ID visible de una sala nueva: CS + tres letras del territorio + consecutivo que no se repite. */
export function roomCode(territory: string, existing: string[]) {
  const letters = territory.normalize("NFD").replace(/[^A-Za-z]/g, "").slice(0, 3).toUpperCase().padEnd(3, "X");
  for (let n = existing.length + 1; ; n++) {
    const code = `CS-${letters}-${String(n).padStart(3, "0")}`;
    if (!existing.includes(code)) return code;
  }
}

/** Sala nueva creada por un administrador: empieza programada, sin asistentes y con todos los roles libres. */
export function buildRoom(d: RoomDraft, existing: Pick<CouncilRoom, "id" | "code">[], admin: { n: string; cargo: string }): CouncilRoom {
  let i = existing.length + 1;
  while (existing.some((r) => r.id === `c${i}`)) i++;
  return {
    id: `c${i}`, code: roomCode(d.territory, existing.map((r) => r.code)), own: true, live: false, members: 0, taken: [],
    admins: [admin], agenda: DEFAULT_AGENDA, bench: [], seed: [],
    schedule: [{ label: d.sessionLabel.trim() || "Primera sesión", when: d.when.trim(), state: "Programada" }],
    ...draftFields(d),
  };
}

/** Campos de la sala que el administrador puede editar. */
export function draftFields(d: RoomDraft) {
  const rules = [`${d.speakMin} min por intervención`, "1 réplica por bancada", "Votación nominal"];
  return {
    name: d.name.trim(), type: d.type, territory: d.territory.trim(), access: d.access, capacity: d.capacity,
    when: d.when.trim(), xp: d.xp, speakSecs: Math.round(d.speakMin * 60), video: d.video,
    bill: { title: d.title.trim(), summary: d.summary.trim(), author: "Mesa directiva", objective: d.objective.trim(), duration: "45 min", rules, yes: 0, no: 0, abstain: 0 },
  };
}

/** Aprobar una solicitud ocupa el cupo del rol pedido; no se aprueba si ese rol ya no tiene cupo. */
export function approveRequest(room: CouncilRoom, role: CouncilRole): { ok: true; room: CouncilRoom } | { ok: false; error: string } {
  if (!roleSeats(room).some((seat) => seat.k === role && seat.free > 0)) return { ok: false, error: `El rol ${role} ya no tiene cupo en esta sala.` };
  return { ok: true, room: { ...room, members: Math.min(room.capacity, room.members + 1), taken: role === "Concejal" ? room.taken : [...room.taken, role] } };
}

/** Iniciar o finalizar la sesión: actualiza el estado de la sala y de su programación. */
export function setRoomLive(room: CouncilRoom, live: boolean): CouncilRoom {
  if (live) {
    const idx = room.schedule.findIndex((item) => item.state !== "Realizada");
    return { ...room, live: true, when: "En sesión ahora", schedule: room.schedule.map((item, i) => (i === idx ? { ...item, state: "En curso" as const } : item)) };
  }
  const schedule = room.schedule.map((item) => (item.state === "En curso" ? { ...item, state: "Realizada" as const } : item));
  return { ...room, live: false, schedule, when: schedule.find((item) => item.state === "Programada")?.when ?? "Por programar" };
}

// ---------- Videollamada ----------

export const VIDEO_MIN_H = 320;
/** Tamaño de la ventana de videollamada al estirarla: nunca se sale de la sala ni queda más pequeña que su espacio original. */
export function clampVideoSize(size: { extra: number; h: number }, limits: { maxExtra: number; maxH: number }) {
  return {
    extra: Math.round(Math.min(Math.max(0, size.extra), Math.max(0, limits.maxExtra))),
    h: Math.round(Math.min(Math.max(VIDEO_MIN_H, size.h), Math.max(VIDEO_MIN_H, limits.maxH))),
  };
}
