// Reglas puras de la plataforma: niveles, permisos del Concejo y validación de presupuesto.
export const LEVEL_FLOORS = [0, 150, 400, 800, 1350, 2060, 2560, 3300, 4200];

export function levelFor(xp: number) {
  let level = 1;
  LEVEL_FLOORS.forEach((floor, i) => { if (xp >= floor) level = i + 1; });
  const floor = LEVEL_FLOORS[level - 1] ?? 0;
  const next = LEVEL_FLOORS[level];
  if (next === undefined) return { level, progress: 100, toNext: 0 };
  return { level, progress: Math.round(((xp - floor) / (next - floor)) * 100), toNext: next - xp };
}

export const COUNCIL_ROLES = ["Concejal", "Presidente/a", "Secretario/a", "Ponente", "Veedor/a ciudadano"] as const;
export type CouncilRole = (typeof COUNCIL_ROLES)[number];

/** Qué puede hacer cada rol en una sesión del Concejo Simulado. */
export function councilCan(role: CouncilRole) {
  return {
    vote: role === "Concejal" || role === "Presidente/a" || role === "Ponente",
    speak: role === "Concejal" || role === "Presidente/a" || role === "Ponente",
    moderate: role === "Presidente/a",
    agenda: role === "Presidente/a" || role === "Secretario/a",
    report: role === "Secretario/a" || role === "Veedor/a ciudadano",
  };
}

/** Motivos por los que un presupuesto no puede presentarse (vacío = válido). */
export function budgetIssues(alloc: Record<string, number>, items: { k: string; l: string; min: number }[]) {
  const issues: string[] = [];
  const total = items.reduce((a, it) => a + (alloc[it.k] ?? 0), 0);
  if (total !== 100) issues.push(total < 100 ? `Te falta asignar ${100 - total}%` : `Te sobra ${total - 100}%`);
  const under = items.filter((it) => (alloc[it.k] ?? 0) < it.min);
  if (under.length) issues.push(`Bajo el mínimo: ${under.map((u) => u.l).join(", ")}`);
  return issues;
}

export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "")).toUpperCase() || "?";
}
