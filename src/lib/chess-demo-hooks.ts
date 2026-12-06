// Acceso de las pantallas de ajedrez al campeonato de demostración guardado en app-store.
import { useCallback, useMemo, useRef } from "react";
import { useApp } from "@/lib/app-store";
import type { Names } from "@/lib/chess-data";
import { ME, type ChessDemo, type DemoOut } from "@/lib/chess-demo";

export function useChessDemo() {
  const app = useApp();
  // Los temporizadores de los rivales leen siempre el estado más reciente, no el del render en que se crearon.
  const latest = useRef(app.chess);
  latest.current = app.chess;
  const set = app.set;
  const run = useCallback((fn: (s: ChessDemo, now: number) => DemoOut): DemoOut => {
    const out = fn(latest.current, Date.now());
    if (!out.error) { latest.current = out.state; set({ chess: out.state }); }
    return out;
  }, [set]);
  const names = useMemo((): Names => ({ ...app.chess.names, [ME]: app.profile.name }), [app.chess.names, app.profile.name]);
  return { state: app.chess, names, user: { id: ME, name: app.profile.name }, run };
}
