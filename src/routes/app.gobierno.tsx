import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import { ArrowLeft, ArrowRight, CheckCircle2, Clock, Download, RotateCcw, Settings2, Target, Users, XCircle } from "lucide-react";
import { PageHeader, Panel, Bar, PrimaryBtn, GhostBtn, Chip } from "@/components/ui-kit";
import { useApp } from "@/lib/app-store";
import { budgetIssues } from "@/lib/progress";
import { BANCADA_PASS, GOV_METRICS, MAX_SHARE, MEDALS, goalPct, medalFor, metricValue, newRun, pendingDecisions, presentPlan, spreadRemainder, type GovActivity, type GovRun } from "@/lib/government";
import { Slider } from "@/components/ui/slider";
import { GovAdmin } from "@/components/gov-admin";

const STEPS = ["Contexto", "Presupuesto", "Decisiones", "Resultado"] as const;

export const Route = createFileRoute("/app/gobierno")({
  head: () => ({
    meta: [
      { title: "Laboratorio de Gobierno — Liderazgo Valiente" },
      { name: "description", content: "Simulaciones de gobierno: reparte el presupuesto, decide ante imprevistos y defiende tu plan ante el Concejo." },
      { property: "og:title", content: "Laboratorio de Gobierno — Liderazgo Valiente" },
      { property: "og:description", content: "Simulaciones de gobierno con decisiones, objetivos e impacto." },
      { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
    ],
  }),
  // La actividad abierta y su paso viven en la URL para poder volver atrás y enlazar.
  // `gestion` abre la administración: "lista", "nueva" o el id de la actividad que se edita.
  validateSearch: (s: Record<string, unknown>): { actividad?: string; paso?: number; gestion?: string } => ({
    ...(typeof s["actividad"] === "string" ? { actividad: s["actividad"] } : {}),
    ...(typeof s["gestion"] === "string" ? { gestion: s["gestion"] } : {}),
    ...(Number.isInteger(Number(s["paso"])) && s["paso"] !== undefined ? { paso: Number(s["paso"]) } : {}),
  }),
  component: Gobierno,
});

const SLIDER_MAX = MAX_SHARE;
const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`);

async function downloadReport(act: GovActivity, run: GovRun, author: string) {
  if (!run.result) return;
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF();
  let y = 20;
  const line = (text: string, size = 11, gap = 7) => { doc.setFontSize(size); for (const part of doc.splitTextToSize(text, 175) as string[]) { if (y > 280) { doc.addPage(); y = 20; } doc.text(part, 18, y); y += gap; } };
  line("Informe de gestión — Laboratorio de Gobierno", 16, 9);
  line(`${act.title} · ${act.role}`, 12);
  line(`Presentado por ${author} · Presupuesto ${act.budget}`);
  y += 3;
  line(`Resultado: ${run.result.approved ? "APROBADO" : "NEGADO"} por el Concejo (${run.result.yes} a favor, ${run.result.no} en contra) · Puntaje ${run.result.score}/100${medalFor(run.result.score) ? ` · Medalla ${medalFor(run.result.score)?.name}` : ""}`);
  y += 3; line("Indicadores", 13, 8);
  for (const m of GOV_METRICS) line(`• ${m.l}: ${metricValue(act, run, m.k)}/100`);
  y += 3; line("Reparto del presupuesto y metas", 13, 8);
  for (const it of act.items) line(`• ${it.l}: ${run.alloc[it.k] ?? 0}% — ${it.goal} (avance ${goalPct(it, run.alloc)}%)`);
  y += 3; line("Decisiones", 13, 8);
  act.events.forEach((ev, i) => { const p = run.picks[i]; line(`• ${ev.title}: ${p == null ? "sin decidir" : ev.choices[p]?.label ?? ""}`); });
  y += 3; line("Ejercicio de simulación con fines pedagógicos. Las cifras no corresponden a un presupuesto real.", 9, 5);
  doc.save(`informe-${act.id}.pdf`);
}

function Gobierno() {
  const app = useApp();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const act = app.govActs.find((a) => a.id === search.actividad);
  const visible = app.govActs.filter((a) => a.published);
  const manage = (gestion?: string) => { void navigate({ to: ".", search: gestion ? { gestion } : {} }); window.scrollTo({ top: 0 }); };
  const go = (actividad?: string, paso?: number) => { void navigate({ to: ".", search: actividad ? { actividad, ...(paso && paso > 1 ? { paso } : {}) } : {} }); window.scrollTo({ top: 0 }); };

  if (search.gestion && !act) return <GovAdmin managing={search.gestion} onManage={manage} onTry={(id) => go(id)} />;

  if (!act) {
    const runs = visible.map((a) => app.gov[a.id]);
    const approved = runs.filter((r) => r?.approvedOnce).length;
    const bests = runs.flatMap((r) => (r?.best != null ? [r.best] : []));
    return (
      <div>
        <PageHeader eyebrow="Simulación" title="Laboratorio de Gobierno" desc="Asume un cargo público, reparte el presupuesto, decide ante los imprevistos y defiende tu plan ante el Concejo."
          action={<GhostBtn onClick={() => manage("lista")}><Settings2 className="h-4 w-4" />Administrar</GhostBtn>} />
        <dl className="grid grid-cols-3 gap-2 text-center">
          {[["Planes aprobados", `${approved}/${visible.length}`], ["Mejor puntaje", bests.length ? `${Math.max(...bests)}/100` : "—"], ["Medallas", String(bests.filter((b) => medalFor(b)).length)]].map(([name, value]) => (
            <div key={name} className="rounded-2xl bg-secondary p-3"><dd className="text-xl font-bold text-primary sm:text-2xl">{value}</dd><dt className="text-xs text-muted-foreground">{name}</dt></div>
          ))}
        </dl>
        <Panel className="mt-4">
          <h2 className="font-bold">¿Cómo funciona?</h2>
          <ol className="mt-3 grid gap-3 text-sm sm:grid-cols-4">
            {["Lee tu cargo, la misión y a quién afectan tus decisiones.", "Reparte el 100% del presupuesto respetando los mínimos legales.", "Decide cómo responder a los imprevistos del año.", "Presenta el plan: las bancadas del Concejo votan según tus resultados."].map((text, i) => (
              <li key={text} className="grid grid-cols-[auto_minmax(0,1fr)] gap-2"><span className="grid h-6 w-6 place-items-center rounded-full bg-primary text-xs font-bold text-primary-foreground">{i + 1}</span><span className="text-muted-foreground"><b className="text-foreground">{STEPS[i]}.</b> {text}</span></li>
            ))}
          </ol>
        </Panel>
        <ul className="mt-5 grid gap-4 md:grid-cols-2">
          {visible.map((a) => {
            const run = app.gov[a.id];
            const medal = run?.best != null ? medalFor(run.best) : null;
            return (
              <li key={a.id}>
                <Panel className="card-hover flex h-full flex-col">
                  <div className="flex flex-wrap gap-2">
                    {run?.approvedOnce ? <Chip tone="success">✓ Aprobado · mejor {run.best}/100</Chip> : run ? <Chip tone="warning">En curso</Chip> : <Chip>Sin empezar</Chip>}
                    {medal && <Chip tone="gold">{medal.icon} {medal.name}</Chip>}
                    <Chip tone="gold">+{a.xp} XP</Chip>
                  </div>
                  <h3 className="mt-3 text-xl font-bold">{a.title}</h3>
                  <p className="mt-1 text-sm font-semibold text-primary">{a.role}</p>
                  <p className="mt-2 flex-1 text-sm text-muted-foreground">{a.mission}</p>
                  <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground"><span>💰 {a.budget}</span><span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{a.minutes} min</span><span>{a.items.length} sectores · {a.events.length} imprevistos</span>{run && run.tries > 0 && <span>{run.tries} {run.tries === 1 ? "presentación" : "presentaciones"}</span>}</p>
                  <PrimaryBtn className="mt-4 w-full sm:w-auto sm:self-start" onClick={() => go(a.id, run?.result ? 4 : 1)} aria-label={`${run?.result ? "Ver resultado de" : run ? "Continuar" : "Empezar"} ${a.title}`}>{run?.result ? "Ver resultado" : run ? "Continuar" : "Empezar"}<ArrowRight className="h-4 w-4" /></PrimaryBtn>
                </Panel>
              </li>
            );
          })}
        </ul>
      </div>
    );
  }

  const run = app.gov[act.id] ?? newRun(act);
  const patch = (fn: (r: GovRun) => Partial<GovRun>) => app.set((st) => { const cur = st.gov[act.id] ?? newRun(act); return { gov: { ...st.gov, [act.id]: { ...cur, ...fn(cur) } } }; });
  const b = run.alloc;
  const total = act.items.reduce((sum, it) => sum + (b[it.k] ?? 0), 0);
  const issues = budgetIssues(b, act.items);
  const pending = pendingDecisions(run);
  const values = GOV_METRICS.map((m) => ({ ...m, v: metricValue(act, run, m.k) }));
  const preview = presentPlan(act, run);
  // Solo se llega a un paso cuando los anteriores están completos.
  const reach = issues.length > 0 ? 2 : pending > 0 ? 3 : run.result ? 4 : 3;
  const step = Math.min(Math.max(search.paso ?? 1, 1), reach);

  const change = (k: string, x: number) => patch((r) => ({ alloc: { ...r.alloc, [k]: Math.max(0, Math.min(x, (r.alloc[k] ?? 0) + (100 - act.items.reduce((sum, it) => sum + (r.alloc[it.k] ?? 0), 0)))) }, result: null }));
  const present = () => {
    if (issues.length) { toast.error(issues[0] ?? ""); go(act.id, 2); return; }
    if (pending) { toast.error("Responde todos los imprevistos antes de presentar"); return; }
    const result = presentPlan(act, run);
    patch((r) => ({ result, tries: r.tries + 1, best: result.approved ? Math.max(r.best ?? 0, result.score) : r.best, approvedOnce: r.approvedOnce || result.approved }));
    if (result.approved && !run.approvedOnce) app.gain(act.xp, `${act.title}: plan aprobado con ${result.score}/100`);
    else if (result.approved) toast(result.score > (run.best ?? 0) ? `Nuevo mejor puntaje: ${result.score}/100` : `Plan aprobado con ${result.score}/100 (tu mejor: ${run.best}/100)`);
    else toast.error(`El Concejo negó el plan: ${result.yes} votos a favor y ${result.no} en contra`);
    go(act.id, 4);
  };

  const board = (
    <div className="space-y-4 lg:sticky lg:top-24 lg:self-start">
      <Panel>
        <h3 className="flex items-center gap-2 font-bold"><Target className="h-4 w-4 text-primary" />Tablero en vivo</h3>
        <ul className="mt-3 space-y-3">
          {values.map((m) => (
            <li key={m.k}>
              <div className="flex justify-between gap-2 text-sm"><span className="text-muted-foreground">{m.l}</span><span className={`font-bold ${m.v >= BANCADA_PASS ? "text-success" : "text-coral"}`}>{m.v}</span></div>
              <Bar value={m.v} className="mt-1" />
            </li>
          ))}
        </ul>
      </Panel>
      <Panel>
        <h3 className="flex items-center gap-2 font-bold"><Users className="h-4 w-4 text-primary" />Así votaría el Concejo</h3>
        <ul className="mt-3 space-y-2 text-sm">
          {values.map((m) => (
            <li key={m.k} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
              {m.v >= BANCADA_PASS ? <CheckCircle2 className="h-4 w-4 text-success" /> : <XCircle className="h-4 w-4 text-coral" />}
              <span className="min-w-0 truncate">{m.bancada}</span><span className="text-xs text-muted-foreground">{m.seats} curules</span>
            </li>
          ))}
        </ul>
        <p className={`mt-3 rounded-xl p-2.5 text-sm font-semibold ${preview.approved ? "bg-success/10 text-success" : "bg-coral/10 text-coral"}`}>{preview.yes} a favor · {preview.no} en contra</p>
        <p className="mt-2 text-xs text-muted-foreground">Cada bancada apoya el plan si su indicador llega a {BANCADA_PASS}.</p>
      </Panel>
    </div>
  );

  return (
    <div>
      <GhostBtn onClick={() => (act.published ? go() : manage("lista"))}><ArrowLeft className="h-4 w-4" />{act.published ? "Volver al laboratorio" : "Volver a la administración"}</GhostBtn>
      {!act.published && <p role="status" className="mt-3 rounded-xl bg-warning/15 p-3 text-sm">Vista de prueba: esta actividad está oculta y los participantes aún no la ven.</p>}
      <p className="mt-4 text-xs font-semibold uppercase tracking-widest text-primary">{act.role}</p>
      <h1 className="mt-1 text-2xl font-bold sm:text-3xl">{act.title}</h1>

      <ol className="mt-4 grid grid-cols-4 gap-1.5 sm:gap-2" aria-label="Pasos de la actividad">
        {STEPS.map((name, i) => {
          const n = i + 1; const open = n <= reach;
          return (
            <li key={name} className="min-w-0">
              <button type="button" disabled={!open} aria-current={n === step ? "step" : undefined} onClick={() => go(act.id, n)}
                className={`flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border px-1.5 py-2 text-xs font-semibold transition sm:gap-2 sm:text-sm ${n === step ? "border-primary bg-primary text-primary-foreground" : open ? "bg-card hover:bg-accent" : "bg-secondary text-muted-foreground opacity-70"}`}>
                <span className="shrink-0">{n < step ? "✓" : `${n}.`}</span><span className="truncate">{name}</span>
              </button>
            </li>
          );
        })}
      </ol>

      {step === 1 && (
        <div className="mt-5 grid gap-5 lg:grid-cols-3">
          <Panel className="lg:col-span-2">
            <h2 className="text-lg font-bold">La situación</h2>
            <p className="mt-2 text-sm">{act.context}</p>
            <h3 className="mt-5 font-bold">Tu misión</h3>
            <p className="mt-2 rounded-xl bg-accent/60 p-3 text-sm">{act.mission}</p>
            <h3 className="mt-5 font-bold">Sectores y metas</h3>
            <ul className="mt-2 grid gap-2 sm:grid-cols-2">
              {act.items.map((it) => <li key={it.k} className="rounded-xl border p-3 text-sm"><p className="font-semibold">{it.l}</p><p className="mt-0.5 text-xs text-muted-foreground">🎯 {it.goal} · mínimo legal {it.min}%</p></li>)}
            </ul>
            <PrimaryBtn className="mt-6 w-full sm:w-auto" onClick={() => go(act.id, 2)}>{app.gov[act.id] ? "Seguir con el presupuesto" : "Empezar a repartir"}<ArrowRight className="h-4 w-4" /></PrimaryBtn>
          </Panel>
          <div className="min-w-0 space-y-4">
            <Panel>
              <dl className="grid grid-cols-2 gap-3 text-sm">
                {[["Presupuesto", act.budget], ["Duración", `${act.minutes} min`], ["Imprevistos", String(act.events.length)], ["Recompensa", `+${act.xp} XP`]].map(([k, v]) => <div key={k} className="rounded-xl bg-secondary p-3"><dt className="text-xs text-muted-foreground">{k}</dt><dd className="font-semibold">{v}</dd></div>)}
              </dl>
            </Panel>
            <Panel>
              <h3 className="font-bold">Quiénes te observan</h3>
              <ul className="mt-3 space-y-2 text-sm">
                {act.actors.map((ac) => <li key={ac.n} className="grid grid-cols-[auto_minmax(0,1fr)] gap-2"><span className="text-lg">{ac.icon}</span><span><span className="block font-semibold">{ac.n}</span><span className="block text-xs text-muted-foreground">Les importa: {GOV_METRICS.find((m) => m.k === ac.cares)?.l.toLowerCase()}</span></span></li>)}
              </ul>
            </Panel>
            <Panel>
              <h3 className="font-bold">Medallas (con el plan aprobado)</h3>
              <ul className="mt-2 space-y-1 text-sm">{MEDALS.map((m) => <li key={m.name}>{m.icon} {m.name}: {m.min} puntos o más</li>)}</ul>
            </Panel>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="mt-5 grid gap-5 lg:grid-cols-[1.5fr_1fr]">
          <Panel>
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2"><h2 className="font-bold">Presupuesto · {act.budget}</h2><span className={`text-sm font-bold ${total !== 100 ? "text-destructive" : "text-success"}`}>{total}% asignado</span></div>
            <p className="mt-1 text-xs text-muted-foreground" role="status">{total < 100 ? `Te falta asignar ${100 - total}%.` : "Asignaste todo el presupuesto. Para subir un sector, baja primero otro."} No alcanza para cumplir todas las metas: decide qué priorizar.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <GhostBtn onClick={() => patch(() => ({ alloc: Object.fromEntries(act.items.map((it) => [it.k, it.min])), result: null }))}>Dejar solo los mínimos</GhostBtn>
              <GhostBtn disabled={total >= 100} onClick={() => patch((r) => ({ alloc: spreadRemainder(act.items, r.alloc, SLIDER_MAX), result: null }))}>Repartir lo que falta</GhostBtn>
            </div>
            <div className="mt-5 space-y-4">
              {act.items.map((s) => {
                const v = b[s.k] ?? 0; const under = v < s.min; const pct = goalPct(s, b);
                return (
                  <div key={s.k} className="rounded-xl border p-4">
                    <div className="mb-1 flex flex-wrap justify-between gap-2 text-sm"><span className="font-semibold">{s.l}</span><span className={`font-bold ${under ? "text-coral" : ""}`}>{v}% <span className="text-xs font-normal text-muted-foreground">(mín. {s.min}% · meta {s.target}%)</span></span></div>
                    <p className="mb-3 text-xs text-muted-foreground">🎯 Objetivo: {s.goal}</p>
                    <Slider aria-label={s.l} value={[v]} max={SLIDER_MAX} step={1} onValueChange={([x]) => change(s.k, x ?? 0)} />
                    <div className="mt-3 flex items-center gap-2 text-xs"><span className="w-24 shrink-0 text-muted-foreground">{pct >= 100 ? "✓ Meta cumplida" : `Meta ${pct}%`}</span><Bar value={pct} /></div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {GOV_METRICS.filter((m) => s.impact[m.k] >= 0.4).map((m) => <Chip key={m.k} tone="success">↑ {m.l}</Chip>)}
                      {under && <Chip tone="coral">Bajo el mínimo legal</Chip>}
                    </div>
                  </div>
                );
              })}
            </div>
            {issues.length > 0 && <p role="alert" className="mt-4 rounded-xl bg-coral/10 p-3 text-sm text-coral">Pendiente: {issues.join(" · ")}</p>}
            <div className="mt-5 grid gap-2 sm:flex">
              <PrimaryBtn disabled={issues.length > 0} onClick={() => go(act.id, 3)}>Continuar a las decisiones<ArrowRight className="h-4 w-4" /></PrimaryBtn>
              <GhostBtn onClick={() => patch(() => ({ alloc: newRun(act).alloc, result: null }))}><RotateCcw className="h-4 w-4" />Restablecer</GhostBtn>
            </div>
          </Panel>
          {board}
        </div>
      )}

      {step === 3 && (
        <div className="mt-5 grid gap-5 lg:grid-cols-[1.5fr_1fr]">
          <div className="min-w-0 space-y-4">
            {act.events.map((ev, i) => {
              const p = run.picks[i]; const chosen = p == null ? null : ev.choices[p];
              return (
                <Panel key={ev.title} className={chosen ? "" : "border-primary/40 bg-accent/40"}>
                  <p className="text-xs font-semibold uppercase tracking-widest text-primary">📰 Imprevisto {i + 1} de {act.events.length}{chosen ? " · decidido" : ""}</p>
                  <h2 className="mt-1 text-lg font-bold">{ev.title}</h2>
                  <p className="mt-1 text-sm">{ev.text}</p>
                  <div className="mt-3 grid gap-2 sm:grid-cols-2" role="group" aria-label={`Respuesta a: ${ev.title}`}>
                    {ev.choices.map((c, ci) => (
                      <button key={c.label} type="button" aria-pressed={p === ci} onClick={() => patch((r) => ({ picks: r.picks.map((x, xi) => (xi === i ? ci : x)), result: null }))}
                        className={`min-h-11 rounded-xl border p-3 text-left text-sm transition ${p === ci ? "border-primary bg-background font-semibold ring-2 ring-primary/30" : "bg-background/70 hover:bg-background"}`}>{c.label}</button>
                    ))}
                  </div>
                  {chosen && (
                    <div className="mt-3 rounded-xl bg-secondary p-3">
                      <p className="text-sm">{chosen.note}</p>
                      <div className="mt-2 flex flex-wrap gap-1.5">{GOV_METRICS.flatMap((m) => { const e = chosen.effect[m.k]; return e ? [<Chip key={m.k} tone={e > 0 ? "success" : "coral"}>{signed(e)} {m.l}</Chip>] : []; })}</div>
                    </div>
                  )}
                </Panel>
              );
            })}
            <Panel>
              <h2 className="font-bold">Presentar al Concejo</h2>
              <p className="mt-1 text-sm text-muted-foreground">{pending > 0 ? `Te ${pending === 1 ? "falta 1 decisión" : `faltan ${pending} decisiones`} por tomar.` : `Con tus resultados actuales el plan ${preview.approved ? "sería aprobado" : "sería negado"}: ${preview.yes} a favor y ${preview.no} en contra. Aún puedes ajustar el presupuesto.`}</p>
              <div className="mt-4 grid gap-2 sm:flex">
                <PrimaryBtn disabled={pending > 0} onClick={present}>Presentar al Concejo</PrimaryBtn>
                <GhostBtn onClick={() => go(act.id, 2)}><ArrowLeft className="h-4 w-4" />Ajustar presupuesto</GhostBtn>
              </div>
            </Panel>
          </div>
          {board}
        </div>
      )}

      {step === 4 && run.result && (() => {
        const res = run.result; const medal = res.approved ? medalFor(res.score) : null;
        const weakest = [...values].sort((x, y) => x.v - y.v)[0];
        const goalsMet = act.items.filter((it) => goalPct(it, b) >= 100);
        return (
          <div className="mt-5 grid gap-5 lg:grid-cols-3">
            <div className="min-w-0 space-y-5 lg:col-span-2">
              <Panel className={res.approved ? "border-success/40 bg-success/10" : "border-coral/40 bg-coral/10"}>
                <p className={`text-xs font-semibold uppercase tracking-widest ${res.approved ? "text-success" : "text-coral"}`}>{res.approved ? "Plan aprobado" : "Plan negado"}</p>
                <h2 className="mt-1 text-xl font-bold sm:text-2xl">El Concejo votó {res.yes} a favor y {res.no} en contra</h2>
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <p className="font-display text-4xl font-bold">{res.score}<span className="text-lg text-muted-foreground">/100</span></p>
                  {medal ? <Chip tone="gold">{medal.icon} Medalla de {medal.name}</Chip> : <Chip>{res.approved ? `Sin medalla (desde ${MEDALS[MEDALS.length - 1]?.min} puntos)` : "Sin medalla: el plan debe ser aprobado"}</Chip>}
                  {<Chip tone="accent">{run.best != null ? `Tu mejor plan aprobado: ${run.best}/100 · ` : ""}{run.tries} {run.tries === 1 ? "presentación" : "presentaciones"}</Chip>}
                </div>
                <p className="mt-3 text-sm">{res.approved ? `Cumpliste ${goalsMet.length} de ${act.items.length} metas.` : "Necesitas el apoyo de más bancadas: sube los indicadores que quedaron por debajo de " + BANCADA_PASS + "."}{weakest ? ` Tu punto más débil es ${weakest.l.toLowerCase()} (${weakest.v}).` : ""}</p>
                <div className="mt-4 grid gap-2 sm:flex sm:flex-wrap">
                  <PrimaryBtn onClick={() => go(act.id, 2)}><RotateCcw className="h-4 w-4" />{res.approved ? "Mejorar mi plan" : "Ajustar y volver a presentar"}</PrimaryBtn>
                  <GhostBtn onClick={() => { void downloadReport(act, run, app.profile.name); }}><Download className="h-4 w-4" />Descargar informe (PDF)</GhostBtn>
                  <GhostBtn onClick={() => go()}>Otra actividad</GhostBtn>
                </div>
              </Panel>
              <Panel>
                <h3 className="font-bold">Voto por bancadas</h3>
                <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                  {values.map((m) => (
                    <li key={m.k} className="rounded-xl border p-3 text-sm">
                      <p className="flex items-center gap-2 font-semibold">{m.v >= BANCADA_PASS ? <CheckCircle2 className="h-4 w-4 shrink-0 text-success" /> : <XCircle className="h-4 w-4 shrink-0 text-coral" />}<span className="min-w-0 truncate">{m.bancada}</span></p>
                      <p className="mt-1 text-xs text-muted-foreground">{m.seats} curules · votó {m.v >= BANCADA_PASS ? "a favor" : "en contra"} · {m.l}: {m.v}</p>
                      <Bar value={m.v} className="mt-2" />
                    </li>
                  ))}
                </ul>
              </Panel>
              <Panel>
                <h3 className="font-bold">Metas del plan</h3>
                <ul className="mt-3 space-y-2">
                  {act.items.map((it) => { const pct = goalPct(it, b); return (
                    <li key={it.k} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border p-3 text-sm">
                      <span className="min-w-0"><span className="block font-semibold">{it.l} · {b[it.k] ?? 0}%</span><span className="block text-xs text-muted-foreground">{it.goal}</span></span>
                      <Chip tone={pct >= 100 ? "success" : pct >= 70 ? "warning" : "coral"}>{pct >= 100 ? "✓ Cumplida" : `${pct}%`}</Chip>
                    </li>
                  ); })}
                </ul>
              </Panel>
            </div>
            <div className="min-w-0 space-y-5">
              <Panel>
                <h3 className="font-bold">Cómo reaccionó la gente</h3>
                <ul className="mt-3 space-y-3 text-sm">
                  {act.actors.map((ac) => { const v = values.find((m) => m.k === ac.cares)?.v ?? 0; const mood = v >= 75 ? ["😀", "Te respaldan públicamente."] : v >= BANCADA_PASS ? ["🙂", "Reconocen avances, piden más."] : ["😠", "Están inconformes con tu gestión."]; return (
                    <li key={ac.n} className="grid grid-cols-[auto_minmax(0,1fr)] gap-2"><span className="text-xl">{mood[0]}</span><span><span className="block font-semibold">{ac.icon} {ac.n}</span><span className="block text-xs text-muted-foreground">{mood[1]} ({GOV_METRICS.find((m) => m.k === ac.cares)?.l}: {v})</span></span></li>
                  ); })}
                </ul>
              </Panel>
              <Panel>
                <h3 className="font-bold">Tus decisiones</h3>
                <ul className="mt-3 space-y-2 text-sm">
                  {act.events.map((ev, i) => { const p = run.picks[i]; return <li key={ev.title}><span className="block text-xs font-semibold text-primary">{ev.title}</span>{p == null ? "Sin decidir" : ev.choices[p]?.label}</li>; })}
                </ul>
              </Panel>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
