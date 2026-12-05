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
