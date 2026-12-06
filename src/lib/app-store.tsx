import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { user, courses, challenges, projects, levels } from "@/lib/data";
import { levelFor } from "@/lib/progress";
import type { CouncilRoom, JoinRequest, Membership } from "@/lib/council";
import { GOV_ACTIVITIES, type GovManaged, type GovRun } from "@/lib/government";
import { COUNCIL_ROOMS, SAMPLE_REQUESTS } from "@/lib/council-rooms";
import { initialChessDemo, type ChessDemo } from "@/lib/chess-demo";

export type CommunityProject = (typeof projects)[number];
export type ChallengeWork = { answers: string[]; submitted: boolean };
/** Concejo: salas (las de muestra y las que cree el administrador), ingresos del usuario y solicitudes por decidir. */
export type CouncilState = { rooms: CouncilRoom[]; memberships: Record<string, Membership>; requests: JoinRequest[] };
export type LogEntry = { id: number; text: string; xp: number; time: string };

type AppState = {
  profile: { name: string; city: string; bio: string };
  xp: number;
  log: LogEntry[];
  unread: number;
  courseDone: Record<string, number>;
  myProjects: CommunityProject[];
  supported: string[];
  collab: string[];
  challenges: Record<number, ChallengeWork>;
  recommended: string | null;
  council: CouncilState;
  /** Laboratorio de Gobierno: avance por actividad. */
  gov: Record<string, GovRun>;
  /** Laboratorio de Gobierno: actividades (las de muestra y las que cree el administrador). */
  govActs: GovManaged[];
  /** Campeonato de ajedrez en modo demostración (campeonatos, inscritos y partidas). */
  chess: ChessDemo;
};

const initialState: AppState = {
  profile: {
    name: user.name, city: user.city,
    bio: "Estudiante de Ciencia Política. Me interesa el empleo juvenil y la integración en la frontera. Concejal simulada con 6 sesiones y autora de EmpleaJoven Cúcuta.",
  },
  xp: user.xp, log: [], unread: 0,
  courseDone: Object.fromEntries(courses.map((c) => [c.id, Math.round((c.progress / 100) * c.lessons)])),
  myProjects: [], supported: [], collab: [],
  challenges: Object.fromEntries(challenges.filter((c) => c.progress > 0).map((c) => [c.id, { answers: ["", "", ""], submitted: false }])),
  recommended: null,
  council: {
    rooms: COUNCIL_ROOMS,
    // Salas que la coordinación ya asignó al usuario (muestra).
    memberships: { c1: { status: "miembro", role: "Concejal", by: "admin" }, c3: { status: "miembro", role: "Veedor/a ciudadano", by: "admin" } },
    requests: SAMPLE_REQUESTS,
  },
  gov: {},
  govActs: GOV_ACTIVITIES.map((a) => ({ ...a, published: true })),
  chess: initialChessDemo(),
};

type Ctx = AppState & {
  set: (patch: Partial<AppState> | ((s: AppState) => Partial<AppState>)) => void;
  /** Suma XP, lo registra en la actividad y avisa al usuario. */
  gain: (xp: number, text: string) => void;
  /** Registra una actividad sin XP. */
  note: (text: string) => void;
};

const AppContext = createContext<Ctx | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState(initialState);
  const xpRef = useRef(initialState.xp);
  const idRef = useRef(0);

  const set = useCallback<Ctx["set"]>((patch) => setState((s) => ({ ...s, ...(typeof patch === "function" ? patch(s) : patch) })), []);
  const push = useCallback((text: string, xp: number) => {
    const entry: LogEntry = { id: ++idRef.current, text, xp, time: new Date().toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit" }) };
    setState((s) => ({ ...s, xp: s.xp + xp, log: [entry, ...s.log].slice(0, 25), unread: s.unread + 1 }));
  }, []);
  const gain = useCallback<Ctx["gain"]>((xp, text) => {
    const before = levelFor(xpRef.current).level;
    xpRef.current += xp;
    const after = levelFor(xpRef.current).level;
    push(text, xp);
    toast.success(`${text} · +${xp} XP`);
    if (after > before) {
      const name = levels[after - 1] ?? "";
      push(`Subiste a nivel ${after}: ${name}`, 0);
      toast.success(`🎉 ¡Subiste a nivel ${after}! ${name}`);
    }
  }, [push]);
  const note = useCallback<Ctx["note"]>((text) => push(text, 0), [push]);

  const value = useMemo(() => ({ ...state, set, gain, note }), [state, set, gain, note]);
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp debe usarse dentro de AppProvider");
  return ctx;
}

/** Avance (0–100) de un reto según el trabajo del usuario. */
export function challengePct(c: (typeof challenges)[number], work: ChallengeWork | undefined) {
  if (!work) return 0;
  if (work.submitted) return 100;
  const filled = work.answers.filter((a) => a.trim().length >= 20).length;
  return Math.max(c.progress, Math.round((filled / 3) * 90));
}

export function coursePct(c: (typeof courses)[number], done: Record<string, number>) {
  return Math.round(((done[c.id] ?? 0) / c.lessons) * 100);
}
