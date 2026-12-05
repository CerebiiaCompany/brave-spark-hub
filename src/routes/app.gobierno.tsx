import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { RotateCcw } from "lucide-react";
import { PageHeader, Panel, Bar, PrimaryBtn, GhostBtn, Chip } from "@/components/ui-kit";
import { useApp } from "@/lib/app-store";
import { budgetIssues } from "@/lib/progress";
import { Slider } from "@/components/ui/slider";

export const Route = createFileRoute("/app/gobierno")({
  head: () => ({
    meta: [
      { title: "Laboratorio de Gobierno — Liderazgo Valiente" },
      { name: "description", content: "Simulaciones de gobierno: presupuesto, crisis y plan de desarrollo con objetivos e impacto." },
      { property: "og:title", content: "Laboratorio de Gobierno — Liderazgo Valiente" },
      { property: "og:description", content: "Simulaciones de gobierno con decisiones, objetivos e impacto." },
      { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Gobierno,
});

type Item = { k: string; l: string; goal: string; min: number; impact: { aprob: number; empleo: number; seguridad: number; bienestar: number } };
type Metric = "aprob" | "empleo" | "seguridad" | "bienestar";
type Choice = { label: string; note: string; effect: Partial<Record<Metric, number>> };
type Activity = { id: string; title: string; role: string; budget: string; xp: number; context: string; event: string; choices: [Choice, Choice]; items: Item[] };

const activities: Activity[] = [
  { id: "pres", title: "Presupuesto municipal", role: "Alcalde/sa de Villa Esperanza", budget: "$100.000 millones", xp: 120,
    context: "Distribuye el presupuesto anual cumpliendo el mínimo de cada sector.",
    event: "Una ola invernal afecta 3 barrios. ¿Cómo respondes?",
    choices: [
      { label: "Declarar calamidad y atender de inmediato", note: "La gente valora la respuesta rápida, pero se frenan algunas obras.", effect: { aprob: 8, bienestar: 6, empleo: -4 } },
      { label: "Mantener el plan y pedir ayuda al departamento", note: "Las obras siguen, pero los barrios afectados sienten abandono.", effect: { empleo: 4, aprob: -8, bienestar: -4 } },
    ],
    items: [
      { k: "educacion", l: "Educación", goal: "Cobertura escolar del 95%", min: 15, impact: { aprob: 0.5, empleo: 0.2, seguridad: 0.1, bienestar: 0.6 } },
      { k: "salud", l: "Salud", goal: "Reducir tiempos de atención 30%", min: 12, impact: { aprob: 0.4, empleo: 0.1, seguridad: 0.1, bienestar: 0.7 } },
      { k: "empleo", l: "Empleo juvenil", goal: "2.000 empleos para jóvenes", min: 10, impact: { aprob: 0.3, empleo: 0.8, seguridad: 0.2, bienestar: 0.3 } },
      { k: "seguridad", l: "Seguridad", goal: "Bajar hurtos 20%", min: 10, impact: { aprob: 0.3, empleo: 0.1, seguridad: 0.9, bienestar: 0.2 } },
      { k: "infra", l: "Infraestructura", goal: "Pavimentar 40 km de vías", min: 8, impact: { aprob: 0.2, empleo: 0.5, seguridad: 0.2, bienestar: 0.3 } },
      { k: "emerg", l: "Gestión del riesgo", goal: "Atender 100% de emergencias", min: 3, impact: { aprob: 0.3, empleo: 0, seguridad: 0.4, bienestar: 0.5 } },
    ] },
  { id: "crisis", title: "Gestión de crisis migratoria", role: "Gobernador/a de frontera", budget: "$40.000 millones", xp: 150,
    context: "Llegan 5.000 personas migrantes en un mes. Prioriza la respuesta.",
    event: "Un medio publica que los albergues están saturados. La presión ciudadana aumenta.",
    choices: [
      { label: "Abrir un albergue adicional con cooperación internacional", note: "Mejora la atención y exige coordinar más actores.", effect: { bienestar: 8, aprob: 4, seguridad: -3 } },
      { label: "Reforzar controles y limitar nuevos ingresos", note: "Baja la presión inmediata, pero deja familias sin atención.", effect: { seguridad: 8, bienestar: -8, aprob: -2 } },
    ],
    items: [
      { k: "albergue", l: "Albergues temporales", goal: "3.000 cupos dignos", min: 15, impact: { aprob: 0.3, empleo: 0, seguridad: 0.3, bienestar: 0.8 } },
      { k: "salud", l: "Atención en salud", goal: "Vacunación del 90%", min: 15, impact: { aprob: 0.4, empleo: 0, seguridad: 0.1, bienestar: 0.8 } },
      { k: "integ", l: "Integración laboral", goal: "1.000 personas con empleo", min: 10, impact: { aprob: 0.2, empleo: 0.9, seguridad: 0.3, bienestar: 0.4 } },
      { k: "educ", l: "Cupos escolares", goal: "Todos los niños estudiando", min: 10, impact: { aprob: 0.4, empleo: 0.1, seguridad: 0.2, bienestar: 0.6 } },
      { k: "control", l: "Control y registro", goal: "Registro del 100%", min: 10, impact: { aprob: 0.3, empleo: 0.1, seguridad: 0.8, bienestar: 0.1 } },
    ] },
  { id: "plan", title: "Plan de desarrollo juvenil", role: "Secretario/a de Juventud", budget: "$15.000 millones", xp: 100,
    context: "Diseña el plan cuatrienal para la juventud del municipio.",
    event: "La Plataforma de Juventudes exige más participación en las decisiones.",
    choices: [
      { label: "Crear una mesa de concertación con voto", note: "El plan tarda más, pero gana legitimidad.", effect: { aprob: 10, bienestar: 3, empleo: -3 } },
      { label: "Hacer una consulta informativa y seguir el cronograma", note: "Se cumple el calendario, pero crece la desconfianza.", effect: { empleo: 3, aprob: -8 } },
    ],
    items: [
      { k: "partic", l: "Participación", goal: "Consejo de juventud activo", min: 10, impact: { aprob: 0.7, empleo: 0.1, seguridad: 0.1, bienestar: 0.3 } },
      { k: "empre", l: "Emprendimiento", goal: "200 emprendimientos financiados", min: 10, impact: { aprob: 0.3, empleo: 0.8, seguridad: 0.1, bienestar: 0.3 } },
      { k: "cultura", l: "Cultura y deporte", goal: "10 escuelas deportivas", min: 10, impact: { aprob: 0.4, empleo: 0.2, seguridad: 0.4, bienestar: 0.6 } },
      { k: "mental", l: "Salud mental", goal: "Línea de atención 24/7", min: 5, impact: { aprob: 0.3, empleo: 0, seguridad: 0.2, bienestar: 0.9 } },
    ] },
];

const metrics = [["aprob", "Aprobación ciudadana"], ["empleo", "Empleo"], ["seguridad", "Seguridad"], ["bienestar", "Bienestar social"]] as const;

function initial(a: Activity) {
  const even = Math.floor(100 / a.items.length);
  const r: Record<string, number> = {};
  a.items.forEach((it, i) => (r[it.k] = i === 0 ? 100 - even * (a.items.length - 1) : even));
  return r;
}

function Gobierno() {
  const app = useApp();
  const [actId, setActId] = useState(activities[0]!.id);
  const act = activities.find((a) => a.id === actId)!;
  const [alloc, setAlloc] = useState<Record<string, Record<string, number>>>(() => Object.fromEntries(activities.map((a) => [a.id, initial(a)])));
  const [choice, setChoice] = useState<Record<string, number>>({});
  const [done, setDone] = useState<Record<string, number>>({});
  const [result, setResult] = useState<Record<string, { score: number; best: boolean }>>({});
  const b = alloc[actId]!;
  const total = Object.values(b).reduce((a, c) => a + c, 0);
  const n = act.items.length;
  const picked = choice[actId] === undefined ? undefined : act.choices[choice[actId]!];
  const calc = (key: Metric) => Math.max(0, Math.min(100, Math.round(act.items.reduce((a, s) => a + (b[s.k] ?? 0) * s.impact[key], 0) * (n / 2.2)) + (picked?.effect[key] ?? 0)));
  const goalPct = (it: Item) => Math.min(100, Math.round(((b[it.k] ?? 0) / Math.max(it.min * 1.8, 1)) * 100));
  const issues = budgetIssues(b, act.items);
  const goalsMet = act.items.filter((it) => goalPct(it) >= 100).length;
  const res = result[actId];
  const change = (k: string, x: number) => {
    const current = b[k] ?? 0;
    // No se puede asignar más del 100% del presupuesto.
    const capped = Math.min(x, current + (100 - total));
    setAlloc({ ...alloc, [actId]: { ...b, [k]: Math.max(0, capped) } });
    if (res) setResult(({ [actId]: _r, ...rest }) => rest);
  };
  const submit = () => {
    if (issues.length) { toast.error(issues[0]!); return; }
    if (!picked) { toast.error("Decide cómo responder al evento antes de presentar"); return; }
    const score = Math.round(metrics.reduce((a, [k]) => a + calc(k), 0) / metrics.length);
    const prev = done[actId];
    setResult({ ...result, [actId]: { score, best: prev === undefined || score > prev } });
    if (prev === undefined) app.gain(act.xp, `${act.title}: plan aprobado con ${score}/100`);
    else toast(score > prev ? `Nuevo mejor puntaje: ${score}/100` : `Puntaje ${score}/100 (tu mejor: ${prev}/100)`);
    setDone({ ...done, [actId]: Math.max(prev ?? 0, score) });
  };
  const weakest = [...metrics].sort((x, y) => calc(x[0]) - calc(y[0]))[0]!;

  return (
    <div>
      <PageHeader eyebrow="Simulación" title="Laboratorio de Gobierno" desc="Asume distintos cargos públicos. Reparte el presupuesto, responde al evento y presenta tu plan." />
      <div className="grid gap-3 sm:grid-cols-3">
        {activities.map((a) => (
          <button key={a.id} onClick={() => setActId(a.id)} className={`rounded-2xl border p-4 text-left transition ${a.id === actId ? "border-primary bg-accent ring-2 ring-primary/30" : "bg-card hover:bg-accent/50"}`}>
            <div className="flex items-center justify-between gap-2"><Chip tone={done[a.id] !== undefined ? "success" : "accent"}>{done[a.id] !== undefined ? `✓ Mejor: ${done[a.id]}/100` : `+${a.xp} XP`}</Chip></div>
            <p className="mt-3 font-bold">{a.title}</p>
            <p className="text-xs text-muted-foreground">{a.role} · {a.budget}</p>
          </button>
        ))}
      </div>

      <Panel className="mt-6">
        <p className="text-xs font-semibold uppercase tracking-widest text-primary">Tu cargo: {act.role}</p>
        <p className="mt-1 text-sm">{act.context}</p>
        <ol className="mt-3 grid gap-2 text-xs text-muted-foreground sm:grid-cols-3">
          <li className={issues.length === 0 ? "font-semibold text-success" : ""}>{issues.length === 0 ? "✓" : "1."} Reparte el 100% respetando los mínimos</li>
          <li className={picked ? "font-semibold text-success" : ""}>{picked ? "✓" : "2."} Responde al evento</li>
          <li className={res ? "font-semibold text-success" : ""}>{res ? "✓" : "3."} Presenta tu plan al Concejo</li>
        </ol>
      </Panel>

      <div className="mt-4 grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <Panel>
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2"><h3 className="font-bold">Presupuesto · {act.budget}</h3><span className={`text-sm font-bold ${total !== 100 ? "text-destructive" : "text-success"}`}>{total}% asignado</span></div>
          <p className="mt-1 text-xs text-muted-foreground" role="status">{total < 100 ? `Te falta asignar ${100 - total}%. Para subir un sector cuando llegues al 100%, baja primero otro.` : "Asignaste todo el presupuesto. Para subir un sector, baja primero otro."}</p>
          <div className="mt-5 space-y-5">
            {act.items.map((s) => {
              const v = b[s.k] ?? 0; const under = v < s.min;
              return (
                <div key={s.k} className="rounded-xl border p-4">
                  <div className="mb-1 flex flex-wrap justify-between gap-2 text-sm"><span className="font-semibold">{s.l}</span><span className={`font-bold ${under ? "text-coral" : ""}`}>{v}% <span className="text-xs font-normal text-muted-foreground">(mín. {s.min}%)</span></span></div>
                  <p className="mb-3 text-xs text-muted-foreground">🎯 Objetivo: {s.goal}</p>
                  <Slider aria-label={s.l} value={[v]} max={60} step={1} onValueChange={([x]) => change(s.k, x ?? 0)} />
                  <div className="mt-3 flex items-center gap-2 text-xs"><span className="w-20 shrink-0 text-muted-foreground">Meta {goalPct(s)}%</span><Bar value={goalPct(s)} /></div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {metrics.filter(([k]) => s.impact[k] >= 0.4).map(([k, l]) => <Chip key={k} tone="success">↑ {l}</Chip>)}
                    {under && <Chip tone="coral">Bajo el mínimo legal</Chip>}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-6 grid gap-2 sm:flex">
            <PrimaryBtn onClick={submit}>Presentar al Concejo</PrimaryBtn>
            <GhostBtn onClick={() => { setAlloc({ ...alloc, [actId]: initial(act) }); setChoice(({ [actId]: _c, ...rest }) => rest); setResult(({ [actId]: _r, ...rest }) => rest); }}><RotateCcw className="h-4 w-4" />Restablecer</GhostBtn>
          </div>
          {(issues.length > 0 || !picked) && <p className="mt-2 text-xs text-muted-foreground">Pendiente: {[...issues, ...(picked ? [] : ["responder al evento"])].join(" · ")}</p>}
        </Panel>
        <div className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <Panel className="bg-accent">
            <p className="text-sm font-semibold text-accent-foreground">📰 Evento</p>
            <p className="mt-1 text-sm">{act.event}</p>
            <div className="mt-3 space-y-2">
              {act.choices.map((c, i) => (
                <button key={c.label} onClick={() => { setChoice({ ...choice, [actId]: i }); if (res) setResult(({ [actId]: _r, ...rest }) => rest); }} className={`w-full rounded-xl border p-3 text-left text-sm transition ${choice[actId] === i ? "border-primary bg-background font-semibold" : "bg-background/60 hover:bg-background"}`}>{c.label}</button>
              ))}
            </div>
            {picked && <p className="mt-3 text-xs text-muted-foreground">{picked.note}</p>}
          </Panel>
          {res && (
            <Panel className="border-success/40 bg-success/10">
              <p className="text-xs font-semibold uppercase tracking-widest text-success">Plan aprobado</p>
              <p className="mt-1 font-display text-3xl font-bold">{res.score}/100</p>
              <p className="mt-2 text-sm">{goalsMet} de {n} metas cumplidas. Tu punto más débil es <b>{weakest[1].toLowerCase()}</b> ({calc(weakest[0])}).</p>
              <p className="mt-2 text-xs text-muted-foreground">Ajusta el reparto y vuelve a presentarlo para mejorar tu puntaje.</p>
            </Panel>
          )}
          {metrics.map(([k, l]) => (
            <Panel key={k}>
              <div className="flex justify-between"><span className="text-sm text-muted-foreground">{l}</span><span className="font-display text-2xl font-bold">{calc(k)}</span></div>
              <Bar value={calc(k)} className="mt-3" />
            </Panel>
          ))}
        </div>
      </div>
    </div>
  );
}
