// Laboratorio de Gobierno: actividades de muestra y reglas puras (indicadores, metas, voto del Concejo y medallas).
export type Metric = "aprob" | "empleo" | "seguridad" | "bienestar";
export const GOV_METRICS: { k: Metric; l: string; bancada: string; seats: number }[] = [
  { k: "aprob", l: "Aprobación ciudadana", bancada: "Bancada Ciudadana", seats: 4 },
  { k: "empleo", l: "Empleo", bancada: "Bancada Productiva", seats: 4 },
  { k: "seguridad", l: "Seguridad", bancada: "Bancada de Convivencia", seats: 4 },
  { k: "bienestar", l: "Bienestar social", bancada: "Bancada Social", seats: 3 },
];
export type GovItem = { k: string; l: string; goal: string; /** % mínimo legal y % con el que la meta se cumple por completo. */ min: number; target: number; impact: Record<Metric, number> };
export type GovChoice = { label: string; note: string; effect: Partial<Record<Metric, number>> };
export type GovEvent = { title: string; text: string; choices: [GovChoice, GovChoice] };
export type GovActor = { n: string; icon: string; cares: Metric };
export type GovActivity = { id: string; title: string; role: string; budget: string; xp: number; minutes: number; context: string; mission: string; actors: GovActor[]; events: GovEvent[]; items: GovItem[] };
export type GovResult = { score: number; yes: number; no: number; approved: boolean };
export type GovRun = { alloc: Record<string, number>; picks: (number | null)[]; result: GovResult | null; best: number | null; tries: number; approvedOnce: boolean };

/** Un indicador pasa cuando llega a este valor: la bancada que lo defiende vota a favor. */
export const BANCADA_PASS = 70;
export const MEDALS = [{ name: "Oro", min: 76, icon: "🥇" }, { name: "Plata", min: 72, icon: "🥈" }, { name: "Bronce", min: 65, icon: "🥉" }] as const;

export function initialAlloc(a: Pick<GovActivity, "items">) {
  const even = Math.floor(100 / a.items.length);
  return Object.fromEntries(a.items.map((it, i) => [it.k, i === 0 ? 100 - even * (a.items.length - 1) : even]));
}
export function newRun(a: GovActivity): GovRun {
  return { alloc: initialAlloc(a), picks: a.events.map(() => null), result: null, best: null, tries: 0, approvedOnce: false };
}

/** Avance de la meta de un sector: se cumple al 100% cuando recibe su porcentaje objetivo. */
export function goalPct(item: Pick<GovItem, "k" | "target">, alloc: Record<string, number>) {
  return Math.min(100, Math.round(((alloc[item.k] ?? 0) / Math.max(item.target, 1)) * 100));
}

/** Indicador (0–100): metas cumplidas ponderadas por cuánto aporta cada sector, más el efecto de las decisiones tomadas. */
export function metricValue(a: Pick<GovActivity, "items" | "events">, run: Pick<GovRun, "alloc" | "picks">, key: Metric) {
  const weight = a.items.reduce((sum, it) => sum + it.impact[key], 0);
  const base = weight > 0 ? a.items.reduce((sum, it) => sum + it.impact[key] * goalPct(it, run.alloc), 0) / weight : 0;
  const events = a.events.reduce((sum, ev, i) => { const p = run.picks[i]; return sum + (p == null ? 0 : ev.choices[p]?.effect[key] ?? 0); }, 0);
  return Math.max(0, Math.min(100, Math.round(base + events)));
}

/** Puntaje (promedio de indicadores) y voto del Concejo: cada bancada apoya si su indicador pasa; se aprueba con mayoría de curules. */
export function presentPlan(a: Pick<GovActivity, "items" | "events">, run: Pick<GovRun, "alloc" | "picks">): GovResult {
  const values = GOV_METRICS.map((m) => ({ ...m, v: metricValue(a, run, m.k) }));
  const score = Math.round(values.reduce((sum, m) => sum + m.v, 0) / values.length);
  const seats = values.reduce((sum, m) => sum + m.seats, 0);
  const yes = values.filter((m) => m.v >= BANCADA_PASS).reduce((sum, m) => sum + m.seats, 0);
  return { score, yes, no: seats - yes, approved: yes > seats / 2 };
}

export function medalFor(score: number) {
  return MEDALS.find((m) => score >= m.min) ?? null;
}

/** Pasos para presentar: presupuesto válido y todas las decisiones tomadas. */
export function pendingDecisions(run: Pick<GovRun, "picks">) {
  return run.picks.filter((p) => p === null).length;
}

/** Reparte lo que falta por asignar en partes iguales, sin pasar del tope por sector. */
export function spreadRemainder(items: Pick<GovItem, "k">[], alloc: Record<string, number>, cap = 60) {
  const next = { ...alloc };
  let left = 100 - items.reduce((sum, it) => sum + (next[it.k] ?? 0), 0);
  for (let guard = 0; left > 0 && guard < 400; guard++) {
    const it = items[guard % items.length];
    if (!it) break;
    if ((next[it.k] ?? 0) < cap) { next[it.k] = (next[it.k] ?? 0) + 1; left--; }
    else if (items.every((x) => (next[x.k] ?? 0) >= cap)) break;
  }
  return next;
}

const I = (aprob: number, empleo: number, seguridad: number, bienestar: number) => ({ aprob, empleo, seguridad, bienestar });

export const GOV_ACTIVITIES: GovActivity[] = [
  { id: "pres", title: "Presupuesto municipal", role: "Alcalde/sa de Villa Esperanza", budget: "$100.000 millones", xp: 120, minutes: 15,
    context: "Es tu primer año de gobierno. El Concejo espera tu propuesta de presupuesto anual y cada sector reclama más recursos de los que hay.",
    mission: "Reparte el presupuesto respetando los mínimos legales, responde a los imprevistos del año y logra que el Concejo apruebe tu plan.",
    actors: [{ n: "Juntas de acción comunal", icon: "🏘️", cares: "aprob" }, { n: "Comerciantes y gremios", icon: "🏪", cares: "empleo" }, { n: "Docentes y personal de salud", icon: "🩺", cares: "bienestar" }],
    events: [
      { title: "Ola invernal", text: "Una ola invernal afecta 3 barrios. ¿Cómo respondes?", choices: [
        { label: "Declarar calamidad y atender de inmediato", note: "La gente valora la respuesta rápida, pero se frenan algunas obras.", effect: { aprob: 8, bienestar: 6, empleo: -4 } },
        { label: "Mantener el plan y pedir ayuda al departamento", note: "Las obras siguen, pero los barrios afectados sienten abandono.", effect: { empleo: 4, aprob: -8, bienestar: -4 } }] },
      { title: "Recaudo menor al esperado", text: "A mitad de año el recaudo cae 6%. Hay que ajustar.", choices: [
        { label: "Aplazar obras y proteger el gasto social", note: "Los programas sociales siguen, pero se pierden empleos de obra.", effect: { bienestar: 5, empleo: -5 } },
        { label: "Recortar programas sociales y mantener las obras", note: "Las obras avanzan, pero las familias más vulnerables lo resienten.", effect: { empleo: 5, bienestar: -6, aprob: -3 } }] },
    ],
    items: [
      { k: "educacion", l: "Educación", goal: "Cobertura escolar del 95%", min: 15, target: 34, impact: I(0.5, 0.2, 0.1, 0.6) },
      { k: "salud", l: "Salud", goal: "Reducir tiempos de atención 30%", min: 12, target: 28, impact: I(0.4, 0.1, 0.1, 0.7) },
      { k: "empleo", l: "Empleo juvenil", goal: "2.000 empleos para jóvenes", min: 10, target: 25, impact: I(0.3, 0.8, 0.2, 0.3) },
      { k: "seguridad", l: "Seguridad", goal: "Bajar hurtos 20%", min: 10, target: 22, impact: I(0.3, 0.1, 0.9, 0.2) },
      { k: "infra", l: "Infraestructura", goal: "Pavimentar 40 km de vías", min: 8, target: 20, impact: I(0.2, 0.5, 0.2, 0.3) },
      { k: "emerg", l: "Gestión del riesgo", goal: "Atender 100% de emergencias", min: 3, target: 12, impact: I(0.3, 0, 0.4, 0.5) },
    ] },
  { id: "crisis", title: "Gestión de crisis migratoria", role: "Gobernador/a de frontera", budget: "$40.000 millones", xp: 150, minutes: 20,
    context: "Llegan 5.000 personas migrantes en un mes. Los municipios de frontera piden apoyo y la ciudadanía está dividida.",
    mission: "Prioriza la respuesta humanitaria sin descuidar la convivencia ni el empleo local, y consigue el respaldo de la Asamblea.",
    actors: [{ n: "Alcaldes de frontera", icon: "🏛️", cares: "seguridad" }, { n: "Organizaciones humanitarias", icon: "🤝", cares: "bienestar" }, { n: "Vecinos de los barrios receptores", icon: "🏘️", cares: "aprob" }],
    events: [
      { title: "Albergues saturados", text: "Un medio publica que los albergues están saturados. La presión ciudadana aumenta.", choices: [
        { label: "Abrir un albergue adicional con cooperación internacional", note: "Mejora la atención y exige coordinar más actores.", effect: { bienestar: 8, aprob: 4, seguridad: -3 } },
        { label: "Reforzar controles y limitar nuevos ingresos", note: "Baja la presión inmediata, pero deja familias sin atención.", effect: { seguridad: 8, bienestar: -8, aprob: -2 } }] },
      { title: "Tensión en un barrio", text: "Comerciantes denuncian competencia informal y hay un brote de rechazo.", choices: [
        { label: "Ferias de empleo conjuntas y mesa de convivencia", note: "Toma tiempo, pero reduce el conflicto de fondo.", effect: { empleo: 5, aprob: 3, seguridad: -2 } },
        { label: "Operativos de espacio público", note: "Ordena las calles, pero aumenta la tensión entre vecinos.", effect: { seguridad: 5, aprob: -5, bienestar: -3 } }] },
    ],
    items: [
      { k: "albergue", l: "Albergues temporales", goal: "3.000 cupos dignos", min: 15, target: 35, impact: I(0.3, 0, 0.3, 0.8) },
      { k: "salud", l: "Atención en salud", goal: "Vacunación del 90%", min: 15, target: 32, impact: I(0.4, 0, 0.1, 0.8) },
      { k: "integ", l: "Integración laboral", goal: "1.000 personas con empleo", min: 10, target: 28, impact: I(0.2, 0.9, 0.3, 0.4) },
      { k: "educ", l: "Cupos escolares", goal: "Todos los niños estudiando", min: 10, target: 25, impact: I(0.4, 0.1, 0.2, 0.6) },
      { k: "control", l: "Control y registro", goal: "Registro del 100%", min: 10, target: 25, impact: I(0.3, 0.1, 0.8, 0.1) },
    ] },
  { id: "plan", title: "Plan de desarrollo juvenil", role: "Secretario/a de Juventud", budget: "$15.000 millones", xp: 100, minutes: 12,
    context: "Debes diseñar el plan cuatrienal para la juventud del municipio con un presupuesto ajustado.",
    mission: "Define en qué invertir para que los jóvenes participen, trabajen y estén bien, y defiende el plan ante el Concejo.",
    actors: [{ n: "Plataforma de Juventudes", icon: "📣", cares: "aprob" }, { n: "Jóvenes emprendedores", icon: "💡", cares: "empleo" }, { n: "Familias y colegios", icon: "👨‍👩‍👧", cares: "bienestar" }],
    events: [
      { title: "Piden más participación", text: "La Plataforma de Juventudes exige más participación en las decisiones.", choices: [
        { label: "Crear una mesa de concertación con voto", note: "El plan tarda más, pero gana legitimidad.", effect: { aprob: 10, bienestar: 3, empleo: -3 } },
        { label: "Hacer una consulta informativa y seguir el cronograma", note: "Se cumple el calendario, pero crece la desconfianza.", effect: { empleo: 3, aprob: -8 } }] },
      { title: "Oferta de una empresa", text: "Una empresa ofrece cofinanciar el plan si se prioriza la formación para el trabajo.", choices: [
        { label: "Aceptar la alianza con metas de empleo", note: "Llegan recursos y cupos, pero cultura y deporte pierden protagonismo.", effect: { empleo: 8, bienestar: -3 } },
        { label: "Mantener el plan equilibrado sin la alianza", note: "Se conserva el equilibrio, aunque con menos oportunidades laborales.", effect: { bienestar: 4, seguridad: 2, empleo: -4 } }] },
    ],
    items: [
      { k: "partic", l: "Participación", goal: "Consejo de juventud activo", min: 10, target: 40, impact: I(0.7, 0.1, 0.1, 0.3) },
      { k: "empre", l: "Emprendimiento", goal: "200 emprendimientos financiados", min: 10, target: 40, impact: I(0.3, 0.8, 0.1, 0.3) },
      { k: "cultura", l: "Cultura y deporte", goal: "10 escuelas deportivas", min: 10, target: 38, impact: I(0.4, 0.2, 0.6, 0.6) },
      { k: "mental", l: "Salud mental", goal: "Línea de atención 24/7", min: 5, target: 30, impact: I(0.3, 0, 0.2, 0.9) },
    ] },
  { id: "conv", title: "Seguridad y convivencia", role: "Secretario/a de Gobierno", budget: "$25.000 millones", xp: 130, minutes: 15,
    context: "Los hurtos y las riñas subieron en el último semestre. La ciudadanía pide resultados y el comercio nocturno teme perder empleos.",
    mission: "Combina prevención y control para bajar los delitos sin afectar el empleo ni la confianza de los barrios.",
    actors: [{ n: "Frentes de seguridad barrial", icon: "🚨", cares: "seguridad" }, { n: "Comercio nocturno", icon: "🍽️", cares: "empleo" }, { n: "Colectivos juveniles", icon: "🎨", cares: "aprob" }],
    events: [
      { title: "Riñas en la zona rosa", text: "Tres fines de semana seguidos con riñas graves en la zona de bares.", choices: [
        { label: "Pacto de horarios con los comerciantes y gestores de convivencia", note: "Baja el conflicto sin cerrar negocios, aunque los resultados tardan.", effect: { empleo: 4, aprob: 4, seguridad: 2 } },
        { label: "Restringir el horario nocturno por decreto", note: "Las riñas bajan rápido, pero se pierden empleos y hay protestas.", effect: { seguridad: 8, empleo: -7, aprob: -4 } }] },
      { title: "Denuncia de abuso", text: "Circula un video de un procedimiento policial con uso excesivo de la fuerza.", choices: [
        { label: "Abrir investigación y reunirte con los jóvenes del barrio", note: "Recuperas confianza, aunque algunos sectores lo ven como debilidad.", effect: { aprob: 7, bienestar: 3, seguridad: -2 } },
        { label: "Respaldar a la institución y esperar el informe", note: "Mantienes la moral de la fuerza pública, pero crece la desconfianza.", effect: { seguridad: 3, aprob: -8 } }] },
    ],
    items: [
      { k: "policia", l: "Vigilancia y cuadrantes", goal: "Respuesta en menos de 8 minutos", min: 15, target: 35, impact: I(0.3, 0.1, 0.9, 0.1) },
      { k: "prev", l: "Prevención con jóvenes", goal: "1.500 jóvenes en programas", min: 12, target: 32, impact: I(0.5, 0.3, 0.5, 0.6) },
      { k: "justicia", l: "Casas de justicia", goal: "Resolver 70% de los conflictos", min: 8, target: 25, impact: I(0.4, 0, 0.4, 0.5) },
      { k: "espacio", l: "Iluminación y espacio público", goal: "40 parques recuperados", min: 8, target: 28, impact: I(0.5, 0.3, 0.5, 0.4) },
      { k: "noche", l: "Economía nocturna segura", goal: "300 negocios formalizados", min: 5, target: 25, impact: I(0.2, 0.9, 0.2, 0.2) },
    ] },
];

// ---------- Administración: crear, validar y probar el equilibrio de una actividad ----------
/** Actividad gestionada por el administrador: solo las publicadas aparecen a los participantes. */
export type GovManaged = GovActivity & { published: boolean };
/** Tope de presupuesto que puede recibir un solo sector. */
export const MAX_SHARE = 60;
export const ITEM_LIMITS = { min: 3, max: 8 } as const;
export const EVENT_LIMITS = { min: 1, max: 4 } as const;

const blankImpact = (): Record<Metric, number> => ({ aprob: 0.3, empleo: 0.3, seguridad: 0.3, bienestar: 0.3 });
export const blankItem = (k: string): GovItem => ({ k, l: "", goal: "", min: 10, target: 30, impact: blankImpact() });
export const blankEvent = (): GovEvent => ({ title: "", text: "", choices: [{ label: "", note: "", effect: {} }, { label: "", note: "", effect: {} }] });
export const blankActivity = (): GovManaged => ({
  id: "", title: "", role: "", budget: "", xp: 100, minutes: 15, context: "", mission: "", published: false,
  actors: [{ n: "", icon: "👥", cares: "aprob" }], events: [blankEvent(), blankEvent()], items: [blankItem("p1"), blankItem("p2"), blankItem("p3")],
});

/** Clave libre para una partida nueva. */
export function nextItemKey(items: Pick<GovItem, "k">[]) {
  let n = items.length + 1;
  while (items.some((it) => it.k === `p${n}`)) n++;
  return `p${n}`;
}

const inRange = (n: number, lo: number, hi: number) => Number.isFinite(n) && n >= lo && n <= hi;

/** Lo que falta para que una actividad se pueda guardar. */
export function activityIssues(a: GovActivity): string[] {
  const out: string[] = [];
  if (a.title.trim().length < 4) out.push("Escribe el título de la actividad");
  if (a.role.trim().length < 3) out.push("Indica el cargo que asume el participante");
  if (!a.budget.trim()) out.push("Indica el monto del presupuesto");
  if (!inRange(a.minutes, 5, 90)) out.push("La duración va de 5 a 90 minutos");
  if (!inRange(a.xp, 10, 500)) out.push("La recompensa va de 10 a 500 XP");
  if (a.context.trim().length < 20) out.push("Describe la situación de partida (mínimo 20 caracteres)");
  if (a.mission.trim().length < 20) out.push("Describe la misión (mínimo 20 caracteres)");
  if (a.actors.length < 1 || a.actors.some((ac) => !ac.n.trim())) out.push("Cada actor necesita un nombre (mínimo un actor)");
  if (a.items.length < ITEM_LIMITS.min || a.items.length > ITEM_LIMITS.max) out.push(`El presupuesto lleva entre ${ITEM_LIMITS.min} y ${ITEM_LIMITS.max} partidas`);
  if (a.items.some((it) => !it.l.trim() || !it.goal.trim())) out.push("Cada partida necesita nombre y objetivo");
  const names = a.items.map((it) => it.l.trim().toLowerCase()).filter(Boolean);
  if (new Set(names).size !== names.length) out.push("Hay partidas con el mismo nombre");
  if (a.items.some((it) => !inRange(it.target, 1, MAX_SHARE))) out.push(`La meta de cada partida va de 1% a ${MAX_SHARE}%`);
  if (a.items.some((it) => !inRange(it.min, 0, MAX_SHARE) || it.min > it.target)) out.push("El mínimo legal de cada partida no puede superar su meta");
  const mins = a.items.reduce((sum, it) => sum + (Number.isFinite(it.min) ? it.min : 0), 0);
  if (mins > 100) out.push(`Los mínimos legales suman ${mins}%: no pueden pasar de 100%`);
  for (const m of GOV_METRICS) if (!a.items.some((it) => it.impact[m.k] > 0)) out.push(`Ninguna partida aporta a «${m.l}»`);
  if (a.events.length < EVENT_LIMITS.min || a.events.length > EVENT_LIMITS.max) out.push(`La actividad lleva entre ${EVENT_LIMITS.min} y ${EVENT_LIMITS.max} imprevistos`);
  if (a.events.some((ev) => !ev.title.trim() || !ev.text.trim() || ev.choices.some((c) => !c.label.trim() || !c.note.trim()))) out.push("Cada imprevisto necesita título, descripción y dos respuestas con su consecuencia");
  return out;
}

/** Identificador libre para una actividad nueva. */
export function newActivityId(ids: string[]) {
  let n = ids.length + 1;
  while (ids.includes(`act-${n}`)) n++;
  return `act-${n}`;
}

/** Limpia el borrador y le asigna identificador si es nueva. */
export function buildActivity(d: GovManaged, ids: string[]): GovManaged {
  const t = (s: string) => s.trim();
  return {
    ...d, id: d.id || newActivityId(ids), title: t(d.title), role: t(d.role), budget: t(d.budget), context: t(d.context), mission: t(d.mission),
    actors: d.actors.map((ac) => ({ ...ac, n: t(ac.n), icon: t(ac.icon) || "👥" })),
    items: d.items.map((it) => ({ ...it, l: t(it.l), goal: t(it.goal) })),
    events: d.events.map((ev) => ({ title: t(ev.title), text: t(ev.text), choices: [{ ...ev.choices[0], label: t(ev.choices[0].label), note: t(ev.choices[0].note) }, { ...ev.choices[1], label: t(ev.choices[1].label), note: t(ev.choices[1].note) }] })),
  };
}

/** Copia oculta de una actividad, lista para editar. */
export function duplicateActivity(a: GovManaged, ids: string[]): GovManaged {
  return { ...a, id: newActivityId(ids), title: `${a.title} (copia)`, published: false };
}

export type Balance = {
  /** Se encontró al menos un plan que el Concejo aprueba. */
  approvable: boolean;
  bestScore: number | null; alloc: Record<string, number> | null; picks: number[] | null;
  /** Se aprueba repartiendo por igual, sin importar las decisiones. */
  tooEasy: boolean;
};

/** Mejor reparto (aproximado) para que las bancadas de `coalition` apoyen el plan, dado el efecto de las decisiones. */
function allocFor(items: GovItem[], bonus: Record<Metric, number>, coalition: Metric[]) {
  const alloc: Record<string, number> = Object.fromEntries(items.map((it) => [it.k, it.min]));
  let left = 100 - items.reduce((sum, it) => sum + it.min, 0);
  if (left < 0) return null;
  const weights = GOV_METRICS.map((m) => items.reduce((sum, it) => sum + it.impact[m.k], 0));
  const value = () => {
    let total = 0; let short = 0;
    GOV_METRICS.forEach((m, i) => {
      const w = weights[i] ?? 0;
      const base = w > 0 ? items.reduce((sum, it) => sum + it.impact[m.k] * Math.min(100, ((alloc[it.k] ?? 0) / Math.max(it.target, 1)) * 100), 0) / w : 0;
      const v = Math.max(0, Math.min(100, base + bonus[m.k]));
      total += v;
      if (coalition.includes(m.k)) short += Math.max(0, BANCADA_PASS - v);
    });
    return total - short * 1000;
  };
  while (left > 0) {
    let best: string | null = null; let bestV = -Infinity;
    for (const it of items) {
      const cur = alloc[it.k] ?? 0;
      if (cur >= MAX_SHARE) continue;
      alloc[it.k] = cur + 1; const v = value(); alloc[it.k] = cur;
      if (v > bestV) { bestV = v; best = it.k; }
    }
    if (best === null) return null;
    alloc[best] = (alloc[best] ?? 0) + 1; left--;
  }
  return alloc;
}

/** Prueba de equilibrio: busca un plan aprobable (probando decisiones y coaliciones de bancadas) y avisa si la actividad es trivial. */
export function balanceCheck(a: Pick<GovActivity, "items" | "events">): Balance {
  const combos: number[][] = a.events.reduce<number[][]>((acc) => acc.flatMap((p) => [[...p, 0], [...p, 1]]), [[]]);
  const seats = GOV_METRICS.reduce((sum, m) => sum + m.seats, 0);
  const coalitions: Metric[][] = [];
  for (let mask = 1; mask < 1 << GOV_METRICS.length; mask++) {
    const group = GOV_METRICS.filter((_, i) => mask & (1 << i));
    if (group.reduce((sum, m) => sum + m.seats, 0) > seats / 2) coalitions.push(group.map((m) => m.k));
  }
  let best: Balance = { approvable: false, bestScore: null, alloc: null, picks: null, tooEasy: false };
  for (const picks of combos) {
    const bonus: Record<Metric, number> = { aprob: 0, empleo: 0, seguridad: 0, bienestar: 0 };
    a.events.forEach((ev, i) => { for (const m of GOV_METRICS) bonus[m.k] += ev.choices[picks[i] ?? 0]?.effect[m.k] ?? 0; });
    for (const coalition of coalitions) {
      const alloc = allocFor(a.items, bonus, coalition);
      if (!alloc) continue;
      const res = presentPlan(a, { alloc, picks });
      if (res.approved && res.score > (best.bestScore ?? -1)) best = { ...best, approvable: true, bestScore: res.score, alloc, picks };
    }
  }
  const even = initialAlloc(a);
  const evenValid = a.items.every((it) => (even[it.k] ?? 0) >= it.min);
  return { ...best, tooEasy: evenValid && combos.every((picks) => presentPlan(a, { alloc: even, picks }).approved) };
}
