import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { CalendarDays, CheckCircle2, Users, X } from "lucide-react";
import { challenges } from "@/lib/data";
import { PageHeader, Panel, Chip, Bar, PrimaryBtn, GhostBtn } from "@/components/ui-kit";
import { useApp, challengePct } from "@/lib/app-store";

export const Route = createFileRoute("/app/retos")({
  head: () => ({ meta: [
    { title: "Retos territoriales — Liderazgo Valiente" }, { name: "description", content: "Retos colaborativos para proponer soluciones a desafíos de la zona de frontera." },
    { property: "og:title", content: "Retos territoriales — Liderazgo Valiente" }, { property: "og:description", content: "Soluciones colaborativas para desafíos de la zona de frontera." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: Retos,
});

const steps = [
  ["Diagnóstico", "¿Cuál es la causa principal del problema y a quién afecta más?"],
  ["Propuesta", "¿Qué solución concreta propone tu equipo y quién la ejecutaría?"],
  ["Medición", "¿Con qué indicador sabrán si funcionó y en cuánto tiempo?"],
] as const;

function Retos() {
  const app = useApp();
  const [filter, setFilter] = useState("Todos");
  const [openId, setOpenId] = useState<number | null>(null);
  const zones = ["Todos", "Mis retos", ...Array.from(new Set(challenges.map((c) => c.zone)))];
  const week = challenges[0]!;
  const open = challenges.find((c) => c.id === openId);
  const work = open ? app.challenges[open.id] : undefined;
  const join = (id: number, title: string) => {
    app.set((s) => ({ challenges: { ...s.challenges, [id]: { answers: ["", "", ""], submitted: false } } }));
    app.gain(20, `Te uniste al reto: ${title}`);
    setOpenId(id);
  };
  const setAnswer = (i: number, v: string) => {
    if (!open || !work) return;
    app.set((s) => ({ challenges: { ...s.challenges, [open.id]: { ...work, answers: work.answers.map((a, j) => (j === i ? v : a)) } } }));
  };
  const filled = work ? work.answers.filter((a) => a.trim().length >= 20).length : 0;
  const submit = () => {
    if (!open || !work) return;
    if (filled < 3) { toast.error("Completa las 3 secciones (mínimo 20 caracteres cada una)"); return; }
    app.set((s) => ({ challenges: { ...s.challenges, [open.id]: { ...work, submitted: true } } }));
    app.gain(open.xp, `Propuesta entregada: ${open.title}`);
  };
  const list = challenges.filter((c) => filter === "Todos" || (filter === "Mis retos" ? !!app.challenges[c.id] : c.zone === filter));
  return (
    <div>
      <PageHeader eyebrow="Retos territoriales" title="Retos de Zona de Frontera" desc="Problemas reales del territorio binacional. Únete, construye tu propuesta en 3 pasos y entrégala para ganar XP." />
      <Panel className="mb-6 bg-navy text-navy-foreground">
        <p className="text-sm text-navy-foreground/70">Reto de la semana</p>
        <h2 className="mt-1 text-2xl font-bold">{week.title}</h2>
        <p className="mt-2 text-sm text-navy-foreground/70">{week.teams} equipos participando · cierra {week.deadline} · +{week.xp} XP</p>
        <button onClick={() => (app.challenges[week.id] ? setOpenId(week.id) : join(week.id, week.title))} className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-bright px-4 text-sm font-semibold text-primary-foreground">{app.challenges[week.id]?.submitted ? "Ver mi propuesta" : app.challenges[week.id] ? "Continuar mi propuesta" : "Unirme al reto"}</button>
      </Panel>
      <div className="-mx-4 mb-5 flex gap-2 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">{zones.map((z) => <button key={z} onClick={() => setFilter(z)} className={`min-h-10 shrink-0 rounded-full px-4 text-sm font-semibold ${filter === z ? "bg-primary text-primary-foreground" : "border bg-background"}`}>{z}</button>)}</div>
      {list.length === 0 && <Panel className="text-center text-sm text-muted-foreground">Aún no te has unido a ningún reto.</Panel>}
      <div className="grid gap-5 md:grid-cols-2">
        {list.map((c) => {
          const w = app.challenges[c.id]; const pct = challengePct(c, w);
          return (
            <Panel key={c.id} className="card-hover">
              <div className="flex justify-between gap-2"><Chip tone={c.zone === "Frontera" ? "coral" : c.zone === "Social" ? "violet" : "success"}>{c.zone}</Chip><span className="text-sm font-bold text-primary">{w?.submitted ? "✓ Entregado" : `+${c.xp} XP`}</span></div>
              <h3 className="mt-4 text-lg font-bold">{c.title}</h3>
              <div className="mt-2 flex flex-wrap gap-3 text-xs text-muted-foreground"><span className="flex items-center gap-1"><Users className="h-3.5 w-3.5" />{c.teams + (w ? 1 : 0)} equipos</span><span className="flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" />Cierra {c.deadline}</span></div>
              {w && <div className="mt-4 flex items-center gap-3"><Bar value={pct} /><span className="shrink-0 text-xs font-semibold">{pct}%</span></div>}
              <PrimaryBtn className="mt-5 w-full sm:w-auto" onClick={() => (w ? setOpenId(c.id) : join(c.id, c.title))}>{w?.submitted ? <><CheckCircle2 className="h-4 w-4" /> Ver mi propuesta</> : w ? "Continuar propuesta" : "Unirme al reto"}</PrimaryBtn>
            </Panel>
          );
        })}
      </div>
      {open && work && (
        <div className="fixed inset-0 z-[60] flex items-end bg-navy/40 sm:items-center sm:justify-center sm:p-6" role="dialog" aria-modal="true" aria-label={`Propuesta: ${open.title}`}>
          <div className="max-h-[100dvh] w-full overflow-y-auto overscroll-contain rounded-t-2xl bg-background p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:max-h-[92vh] sm:max-w-2xl sm:rounded-2xl sm:p-7">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-4"><div className="min-w-0"><p className="text-xs font-bold uppercase tracking-widest text-primary">Espacio de trabajo · cierra {open.deadline}</p><h2 className="mt-1 break-words text-xl font-bold sm:text-2xl">{open.title}</h2></div><button onClick={() => setOpenId(null)} className="grid h-11 w-11 place-items-center rounded-lg hover:bg-accent" aria-label="Cerrar"><X className="h-5 w-5" /></button></div>
            <div className="mt-4 flex items-center gap-3 text-sm"><span className="shrink-0 text-muted-foreground">{work.submitted ? "Entregado" : `${filled}/3 secciones`}</span><Bar value={challengePct(open, work)} /></div>
            <div className="mt-5 space-y-4">
              {steps.map(([t, q], i) => (
                <label key={t} className="block">
                  <span className="text-sm font-semibold">{i + 1}. {t}</span><span className="block text-xs text-muted-foreground">{q}</span>
                  <textarea disabled={work.submitted} value={work.answers[i] ?? ""} onChange={(e) => setAnswer(i, e.target.value)} className="mt-2 h-24 w-full rounded-xl border bg-background p-3 text-sm disabled:opacity-70" placeholder="Escribe aquí..." />
                </label>
              ))}
            </div>
            {work.submitted
              ? <p className="mt-5 rounded-xl bg-success/10 p-4 text-sm font-semibold text-success">✓ Propuesta entregada. El jurado la revisará al cierre del reto.</p>
              : <div className="mt-5 grid gap-2 sm:grid-cols-2"><GhostBtn onClick={() => { setOpenId(null); toast("Avance guardado"); }}>Guardar y salir</GhostBtn><PrimaryBtn disabled={filled < 3} onClick={submit}>Entregar propuesta · +{open.xp} XP</PrimaryBtn></div>}
          </div>
        </div>
      )}
    </div>
  );
}
