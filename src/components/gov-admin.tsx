// Administración del Laboratorio de Gobierno: lista de actividades y pantalla completa para crear o editar una.
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, Copy, Eye, EyeOff, Pencil, Play, Plus, Trash2 } from "lucide-react";
import { Chip, GhostBtn, Panel, PrimaryBtn } from "@/components/ui-kit";
import { useApp } from "@/lib/app-store";
import {
  EVENT_LIMITS, GOV_METRICS, ITEM_LIMITS, MAX_SHARE, activityIssues, balanceCheck, blankActivity, blankEvent, blankItem, buildActivity,
  duplicateActivity, medalFor, nextItemKey, type Balance, type GovActor, type GovChoice, type GovEvent, type GovItem, type GovManaged, type Metric,
} from "@/lib/government";

/** Valor de `?gestion=` que abre la pantalla de crear actividad. */
const NEW_ACTIVITY = "nueva";
const field = "mt-1 min-h-11 w-full rounded-xl border bg-background px-3 text-sm";
const area = "mt-1 h-24 w-full rounded-xl border bg-background p-3 text-sm";
const label = "block text-xs font-semibold text-muted-foreground";
const sectionTitle = "flex items-center gap-2 font-bold";
const num = (n: number) => (Number.isNaN(n) ? "" : n);
const EFFECTS = Array.from({ length: 31 }, (_, i) => 15 - i);
const isMetric = (v: string): v is Metric => GOV_METRICS.some((m) => m.k === v);

function Step({ n, children }: { n: number; children: string }) {
  return <h3 className={sectionTitle}><span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-primary text-xs text-primary-foreground">{n}</span>{children}</h3>;
}

function BalancePanel({ balance, act }: { balance: Balance | null; act: GovManaged }) {
  if (!balance) return <p className="mt-2 text-sm text-muted-foreground">Completa los pendientes para probar si la actividad se puede aprobar.</p>;
  const medal = balance.bestScore != null ? medalFor(balance.bestScore) : null;
  return (
    <div className="mt-2 space-y-3 text-sm">
      {balance.approvable ? (
        <p role="status" className="rounded-xl bg-success/10 p-3 font-semibold text-success">✓ Existe un plan que el Concejo aprueba · mejor puntaje encontrado {balance.bestScore}/100{medal ? ` (${medal.icon} ${medal.name})` : " (sin medalla)"}</p>
      ) : (
        <p role="alert" className="rounded-xl bg-coral/10 p-3 font-semibold text-coral">No encontramos ningún reparto que el Concejo apruebe. Baja los mínimos o las metas, o suaviza los efectos negativos de los imprevistos.</p>
      )}
      {balance.tooEasy && <p role="status" className="rounded-xl bg-warning/15 p-3">Demasiado fácil: el plan se aprueba repartiendo por igual, sin importar las decisiones. Sube las metas o los mínimos.</p>}
      {balance.approvable && balance.alloc && (
        <details className="rounded-xl border p-3">
          <summary className="cursor-pointer font-semibold">Ver un plan que aprueba</summary>
          <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
            {act.items.map((it) => <li key={it.k}>{it.l || "Partida"}: {balance.alloc?.[it.k] ?? 0}%</li>)}
            {act.events.map((ev, i) => <li key={i}>{ev.title || `Imprevisto ${i + 1}`}: {ev.choices[balance.picks?.[i] ?? 0]?.label}</li>)}
          </ul>
        </details>
      )}
    </div>
  );
}

/** Pantalla completa para crear o editar una actividad. */
function ActivityScreen({ initial, onSave, onClose }: { initial: GovManaged; onSave: (draft: GovManaged, publish: boolean) => void; onClose: () => void }) {
  const [d, setD] = useState<GovManaged>(initial);
  const [tried, setTried] = useState(false);
  const editing = Boolean(initial.id);
  const issues = activityIssues(d);
  const balance = useMemo(() => (activityIssues(d).length === 0 ? balanceCheck(d) : null), [d]);
  const up = (patch: Partial<GovManaged>) => setD((cur) => ({ ...cur, ...patch }));
  const upItem = (i: number, patch: Partial<GovItem>) => up({ items: d.items.map((it, x) => (x === i ? { ...it, ...patch } : it)) });
  const upActor = (i: number, patch: Partial<GovActor>) => up({ actors: d.actors.map((ac, x) => (x === i ? { ...ac, ...patch } : ac)) });
  const upEvent = (i: number, patch: Partial<GovEvent>) => up({ events: d.events.map((ev, x) => (x === i ? { ...ev, ...patch } : ev)) });
  const upChoice = (i: number, ci: number, patch: Partial<GovChoice>) => {
    const ev = d.events[i]; if (!ev) return;
    const next = (c: GovChoice, idx: number) => (idx === ci ? { ...c, ...patch } : c);
    upEvent(i, { choices: [next(ev.choices[0], 0), next(ev.choices[1], 1)] });
  };
  const mins = d.items.reduce((sum, it) => sum + (Number.isFinite(it.min) ? it.min : 0), 0);
  const submit = (publish: boolean) => {
    setTried(true);
    if (issues.length) { toast.error(issues[0] ?? ""); return; }
    if (publish && !balance?.approvable) { toast.error("No se puede publicar: ningún plan resulta aprobable"); return; }
    onSave(d, publish);
  };

  return (
    <form onSubmit={(event) => { event.preventDefault(); submit(d.published); }}>
      <GhostBtn type="button" onClick={onClose}><ArrowLeft className="h-4 w-4" />Volver a la administración</GhostBtn>
      <h1 className="mt-4 text-2xl font-bold sm:text-3xl">{editing ? `Editar «${initial.title}»` : "Crear actividad"}</h1>
      <p className="mt-1 max-w-2xl text-sm text-muted-foreground">Define el cargo, la situación, el presupuesto y los imprevistos. A la derecha verás si la actividad se puede aprobar antes de publicarla.</p>

      <div className="mt-5 grid gap-5 lg:grid-cols-3">
        <div className="min-w-0 space-y-5 lg:col-span-2">
          <Panel>
            <Step n={1}>Datos básicos</Step>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2"><label htmlFor="act-titulo" className={label}>Título de la actividad</label><input id="act-titulo" value={d.title} onChange={(e) => up({ title: e.target.value })} maxLength={70} className={field} placeholder="Ej.: Plan de movilidad sostenible" /></div>
              <div className="sm:col-span-2"><label htmlFor="act-cargo" className={label}>Cargo que asume el participante</label><input id="act-cargo" value={d.role} onChange={(e) => up({ role: e.target.value })} maxLength={70} className={field} placeholder="Ej.: Secretario/a de Movilidad" /></div>
              <div><label htmlFor="act-monto" className={label}>Monto del presupuesto</label><input id="act-monto" value={d.budget} onChange={(e) => up({ budget: e.target.value })} maxLength={30} className={field} placeholder="Ej.: $30.000 millones" /></div>
              <div className="grid grid-cols-2 gap-3">
                <div><label htmlFor="act-min" className={label}>Duración (min)</label><input id="act-min" type="number" inputMode="numeric" min={5} max={90} value={num(d.minutes)} onChange={(e) => up({ minutes: e.target.valueAsNumber })} className={field} /></div>
                <div><label htmlFor="act-xp" className={label}>Recompensa (XP)</label><input id="act-xp" type="number" inputMode="numeric" min={10} max={500} value={num(d.xp)} onChange={(e) => up({ xp: e.target.valueAsNumber })} className={field} /></div>
              </div>
            </div>
          </Panel>

          <Panel>
            <Step n={2}>Contexto y misión</Step>
            <div className="mt-3 grid gap-3">
              <div><label htmlFor="act-contexto" className={label}>La situación de partida</label><textarea id="act-contexto" value={d.context} onChange={(e) => up({ context: e.target.value })} maxLength={400} className={area} placeholder="Qué está pasando cuando el participante asume el cargo" /></div>
              <div><label htmlFor="act-mision" className={label}>La misión</label><textarea id="act-mision" value={d.mission} onChange={(e) => up({ mission: e.target.value })} maxLength={300} className={area} placeholder="Qué debe lograr" /></div>
            </div>
          </Panel>

          <Panel>
            <Step n={3}>Actores</Step>
            <p className="mt-1 text-xs text-muted-foreground">Quiénes observan la gestión y qué indicador le importa a cada uno.</p>
            <ul className="mt-3 space-y-3">
              {d.actors.map((ac, i) => (
                <li key={i} className="grid grid-cols-[4rem_minmax(0,1fr)] gap-2 rounded-xl border p-3 sm:grid-cols-[4rem_minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
                  <div><label className={label}>Ícono<input aria-label={`Ícono del actor ${i + 1}`} value={ac.icon} onChange={(e) => upActor(i, { icon: e.target.value })} maxLength={4} className={`${field} text-center`} /></label></div>
                  <div><label className={label}>Nombre<input aria-label={`Nombre del actor ${i + 1}`} value={ac.n} onChange={(e) => upActor(i, { n: e.target.value })} maxLength={50} className={field} placeholder="Ej.: Gremio de transportadores" /></label></div>
                  <div className="col-span-2 sm:col-span-1"><label className={label}>Le importa<select aria-label={`Indicador que le importa al actor ${i + 1}`} value={ac.cares} onChange={(e) => { if (isMetric(e.target.value)) upActor(i, { cares: e.target.value }); }} className={field}>{GOV_METRICS.map((m) => <option key={m.k} value={m.k}>{m.l}</option>)}</select></label></div>
                  <GhostBtn type="button" className="col-span-2 sm:col-span-1" disabled={d.actors.length <= 1} aria-label={`Quitar actor ${i + 1}`} onClick={() => up({ actors: d.actors.filter((_, x) => x !== i) })}><Trash2 className="h-4 w-4" /><span className="sm:hidden">Quitar</span></GhostBtn>
                </li>
              ))}
            </ul>
            <GhostBtn type="button" className="mt-3" disabled={d.actors.length >= 5} onClick={() => up({ actors: [...d.actors, { n: "", icon: "👥", cares: "aprob" }] })}><Plus className="h-4 w-4" />Añadir actor</GhostBtn>
          </Panel>

          <Panel>
            <Step n={4}>Partidas del presupuesto</Step>
            <p className="mt-1 text-xs text-muted-foreground">Cada partida tiene un objetivo, un mínimo legal y la meta (el porcentaje con el que el objetivo se cumple del todo, máximo {MAX_SHARE}%). El aporte indica cuánto mejora cada indicador, de 0 (nada) a 10 (mucho).</p>
            <p className={`mt-2 text-xs font-semibold ${mins > 100 ? "text-coral" : "text-muted-foreground"}`}>Los mínimos legales suman {mins}% de 100%.</p>
            <ul className="mt-3 space-y-3">
              {d.items.map((it, i) => (
                <li key={it.k} className="rounded-xl border p-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div><label className={label}>Nombre de la partida<input aria-label={`Nombre de la partida ${i + 1}`} value={it.l} onChange={(e) => upItem(i, { l: e.target.value })} maxLength={40} className={field} placeholder="Ej.: Transporte público" /></label></div>
                    <div><label className={label}>Objetivo<input aria-label={`Objetivo de la partida ${i + 1}`} value={it.goal} onChange={(e) => upItem(i, { goal: e.target.value })} maxLength={70} className={field} placeholder="Ej.: 50 buses eléctricos en operación" /></label></div>
                    <div className="grid grid-cols-2 gap-3 sm:col-span-2 sm:max-w-xs">
                      <div><label className={label}>Mínimo legal %<input aria-label={`Mínimo legal de la partida ${i + 1}`} type="number" inputMode="numeric" min={0} max={MAX_SHARE} value={num(it.min)} onChange={(e) => upItem(i, { min: e.target.valueAsNumber })} className={field} /></label></div>
                      <div><label className={label}>Meta %<input aria-label={`Meta de la partida ${i + 1}`} type="number" inputMode="numeric" min={1} max={MAX_SHARE} value={num(it.target)} onChange={(e) => upItem(i, { target: e.target.valueAsNumber })} className={field} /></label></div>
                    </div>
                  </div>
                  <fieldset className="mt-3">
                    <legend className={label}>Aporte a cada indicador (0–10)</legend>
                    <div className="mt-1 grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {GOV_METRICS.map((m) => (
                        <label key={m.k} className="text-xs text-muted-foreground">{m.l}
                          <select aria-label={`Aporte de la partida ${i + 1} a ${m.l}`} value={Math.round(it.impact[m.k] * 10)} onChange={(e) => upItem(i, { impact: { ...it.impact, [m.k]: Number(e.target.value) / 10 } })} className={field}>{Array.from({ length: 11 }, (_, v) => <option key={v} value={v}>{v}</option>)}</select>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                  <GhostBtn type="button" className="mt-3" disabled={d.items.length <= ITEM_LIMITS.min} onClick={() => up({ items: d.items.filter((_, x) => x !== i) })}><Trash2 className="h-4 w-4" />Quitar partida {i + 1}</GhostBtn>
                </li>
              ))}
            </ul>
            <GhostBtn type="button" className="mt-3" disabled={d.items.length >= ITEM_LIMITS.max} onClick={() => up({ items: [...d.items, blankItem(nextItemKey(d.items))] })}><Plus className="h-4 w-4" />Añadir partida</GhostBtn>
          </Panel>

          <Panel>
            <Step n={5}>Imprevistos</Step>
            <p className="mt-1 text-xs text-muted-foreground">Cada imprevisto ofrece dos respuestas. Indica la consecuencia que verá el participante y cuántos puntos suma o resta a cada indicador.</p>
            <ul className="mt-3 space-y-3">
              {d.events.map((ev, i) => (
                <li key={i} className="rounded-xl border p-3">
                  <p className="text-xs font-semibold uppercase tracking-widest text-primary">Imprevisto {i + 1}</p>
                  <div className="mt-2 grid gap-3">
                    <div><label className={label}>Título<input aria-label={`Título del imprevisto ${i + 1}`} value={ev.title} onChange={(e) => upEvent(i, { title: e.target.value })} maxLength={50} className={field} placeholder="Ej.: Paro de transportadores" /></label></div>
                    <div><label className={label}>Qué ocurre<textarea aria-label={`Descripción del imprevisto ${i + 1}`} value={ev.text} onChange={(e) => upEvent(i, { text: e.target.value })} maxLength={200} className="mt-1 h-16 w-full rounded-xl border bg-background p-3 text-sm" /></label></div>
                  </div>
                  <div className="mt-3 grid gap-3 md:grid-cols-2">
                    {ev.choices.map((c, ci) => (
                      <fieldset key={ci} className="rounded-xl bg-secondary p-3">
                        <legend className="px-1 text-xs font-bold">Respuesta {ci === 0 ? "A" : "B"}</legend>
                        <label className={label}>Qué decide<input aria-label={`Imprevisto ${i + 1}, respuesta ${ci === 0 ? "A" : "B"}`} value={c.label} onChange={(e) => upChoice(i, ci, { label: e.target.value })} maxLength={80} className={field} /></label>
                        <label className={`${label} mt-2`}>Consecuencia<input aria-label={`Imprevisto ${i + 1}, consecuencia ${ci === 0 ? "A" : "B"}`} value={c.note} onChange={(e) => upChoice(i, ci, { note: e.target.value })} maxLength={120} className={field} /></label>
                        <div className="mt-2 grid grid-cols-2 gap-2">
                          {GOV_METRICS.map((m) => (
                            <label key={m.k} className="text-xs text-muted-foreground">{m.l}
                              <select aria-label={`Imprevisto ${i + 1}, respuesta ${ci === 0 ? "A" : "B"}: efecto en ${m.l}`} value={c.effect[m.k] ?? 0} className={field}
                                onChange={(e) => { const v = Number(e.target.value); const effect = { ...c.effect }; if (v === 0) delete effect[m.k]; else effect[m.k] = v; upChoice(i, ci, { effect }); }}>
                                {EFFECTS.map((v) => <option key={v} value={v}>{v > 0 ? `+${v}` : v}</option>)}
                              </select>
                            </label>
                          ))}
                        </div>
                      </fieldset>
                    ))}
                  </div>
                  <GhostBtn type="button" className="mt-3" disabled={d.events.length <= EVENT_LIMITS.min} onClick={() => up({ events: d.events.filter((_, x) => x !== i) })}><Trash2 className="h-4 w-4" />Quitar imprevisto {i + 1}</GhostBtn>
                </li>
              ))}
            </ul>
            <GhostBtn type="button" className="mt-3" disabled={d.events.length >= EVENT_LIMITS.max} onClick={() => up({ events: [...d.events, blankEvent()] })}><Plus className="h-4 w-4" />Añadir imprevisto</GhostBtn>
          </Panel>
        </div>

        <div className="min-w-0 space-y-4 lg:sticky lg:top-24 lg:self-start">
          <Panel>
            <h3 className="font-bold">Prueba de equilibrio</h3>
            <BalancePanel balance={balance} act={d} />
            <p className="mt-3 text-xs text-muted-foreground">Las bancadas apoyan el plan si su indicador llega a 70; se aprueba con mayoría de curules.</p>
          </Panel>
          <Panel>
            <h3 className="font-bold">{issues.length ? `Pendientes (${issues.length})` : "Lista para guardar"}</h3>
            {issues.length > 0 && <ul className={`mt-2 list-disc space-y-1 pl-5 text-sm ${tried ? "text-coral" : "text-muted-foreground"}`} {...(tried ? { role: "alert" } : {})}>{issues.map((issue) => <li key={issue}>{issue}</li>)}</ul>}
            <div className="mt-4 grid gap-2">
              {d.published ? (
                <PrimaryBtn type="submit">Guardar cambios</PrimaryBtn>
              ) : (
                <>
                  <PrimaryBtn type="button" onClick={() => submit(true)}>Guardar y publicar</PrimaryBtn>
                  <GhostBtn type="button" onClick={() => submit(false)}>Guardar oculta</GhostBtn>
                </>
              )}
              <GhostBtn type="button" onClick={onClose}>Cancelar</GhostBtn>
            </div>
            {editing && <p className="mt-3 text-xs text-muted-foreground">Al guardar cambios, el avance que tenías en esta actividad se reinicia.</p>}
          </Panel>
        </div>
      </div>
    </form>
  );
}

export function GovAdmin({ managing, onManage, onTry }: { managing: string; onManage: (gestion?: string) => void; onTry: (id: string) => void }) {
  const app = useApp();
  const acts = app.govActs;
  const [confirming, setConfirming] = useState<string | null>(null);
  const balances = useMemo(() => new Map(acts.map((a) => [a.id, balanceCheck(a)])), [acts]);
  const ids = acts.map((a) => a.id);
  const target = acts.find((a) => a.id === managing);

  if (managing === NEW_ACTIVITY || target) {
    return (
      <ActivityScreen key={target?.id ?? NEW_ACTIVITY} initial={target ?? blankActivity()} onClose={() => onManage("lista")}
        onSave={(draft, publish) => {
          const built = { ...buildActivity(draft, ids), published: publish };
          app.set((st) => ({
            govActs: st.govActs.some((a) => a.id === built.id) ? st.govActs.map((a) => (a.id === built.id ? built : a)) : [...st.govActs, built],
            gov: Object.fromEntries(Object.entries(st.gov).filter(([id]) => id !== built.id)),
          }));
          toast.success(publish ? `«${built.title}» quedó publicada` : `«${built.title}» se guardó oculta`);
          onManage("lista");
        }} />
    );
  }

  const setPublished = (a: GovManaged, published: boolean) => {
    if (published && !balances.get(a.id)?.approvable) { toast.error("No se puede publicar: ningún plan resulta aprobable. Edita la actividad."); return; }
    app.set((st) => ({ govActs: st.govActs.map((x) => (x.id === a.id ? { ...x, published } : x)) }));
    toast.success(published ? `«${a.title}» ahora la ven los participantes` : `«${a.title}» quedó oculta`);
  };
  const duplicate = (a: GovManaged) => {
    const copy = duplicateActivity(a, ids);
    app.set((st) => ({ govActs: [...st.govActs, copy] }));
    toast.success("Copia creada como oculta");
    onManage(copy.id);
  };
  const remove = (a: GovManaged) => {
    app.set((st) => ({ govActs: st.govActs.filter((x) => x.id !== a.id), gov: Object.fromEntries(Object.entries(st.gov).filter(([id]) => id !== a.id)) }));
    setConfirming(null);
    toast.success(`«${a.title}» se eliminó`);
  };

  return (
    <div>
      <GhostBtn onClick={() => onManage()}><ArrowLeft className="h-4 w-4" />Volver al laboratorio</GhostBtn>
      <div className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-widest text-primary">Administrar</p>
          <h1 className="mt-1 text-2xl font-bold sm:text-3xl">Actividades del Laboratorio de Gobierno</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">Crea, edita, duplica y publica las actividades. Solo las publicadas aparecen a los participantes.</p>
        </div>
        <PrimaryBtn onClick={() => onManage(NEW_ACTIVITY)}><Plus className="h-4 w-4" />Crear actividad</PrimaryBtn>
      </div>

      <dl className="mt-5 grid grid-cols-3 gap-2 text-center">
        {[["Actividades", acts.length], ["Publicadas", acts.filter((a) => a.published).length], ["Ocultas", acts.filter((a) => !a.published).length]].map(([name, value]) => (
          <div key={name} className="rounded-2xl bg-secondary p-3"><dd className="text-xl font-bold text-primary sm:text-2xl">{value}</dd><dt className="text-xs text-muted-foreground">{name}</dt></div>
        ))}
      </dl>

      <ul className="mt-5 space-y-4">
        {acts.map((a) => {
          const bal = balances.get(a.id);
          return (
            <li key={a.id}>
              <Panel>
                <div className="flex flex-wrap gap-2">
                  {a.published ? <Chip tone="success">Publicada</Chip> : <Chip tone="warning">Oculta</Chip>}
                  {bal?.approvable ? <Chip>Mejor puntaje posible {bal.bestScore}/100</Chip> : <Chip tone="coral">Sin plan aprobable</Chip>}
                  {bal?.tooEasy && <Chip tone="warning">Demasiado fácil</Chip>}
                </div>
                <h2 className="mt-3 text-lg font-bold">{a.title}</h2>
                <p className="text-sm font-semibold text-primary">{a.role}</p>
                <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground"><span>💰 {a.budget}</span><span>{a.minutes} min</span><span>+{a.xp} XP</span><span>{a.items.length} partidas · {a.events.length} imprevistos · {a.actors.length} actores</span></p>
                <div className="mt-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
                  <GhostBtn onClick={() => onManage(a.id)} aria-label={`Editar ${a.title}`}><Pencil className="h-4 w-4" />Editar</GhostBtn>
                  <GhostBtn onClick={() => onTry(a.id)} aria-label={`Probar ${a.title}`}><Play className="h-4 w-4" />Probar</GhostBtn>
                  <GhostBtn onClick={() => duplicate(a)} aria-label={`Duplicar ${a.title}`}><Copy className="h-4 w-4" />Duplicar</GhostBtn>
                  <GhostBtn onClick={() => setPublished(a, !a.published)} aria-label={`${a.published ? "Ocultar" : "Publicar"} ${a.title}`}>{a.published ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}{a.published ? "Ocultar" : "Publicar"}</GhostBtn>
                  {confirming === a.id ? (
                    <span className="col-span-2 flex flex-wrap items-center gap-2 text-sm" role="group" aria-label={`Confirmar eliminación de ${a.title}`}>
                      ¿Eliminar definitivamente?
                      <GhostBtn onClick={() => remove(a)}>Sí, eliminar</GhostBtn>
                      <GhostBtn onClick={() => setConfirming(null)}>No</GhostBtn>
                    </span>
                  ) : (
                    <GhostBtn onClick={() => setConfirming(a.id)} aria-label={`Eliminar ${a.title}`}><Trash2 className="h-4 w-4" />Eliminar</GhostBtn>
                  )}
                </div>
              </Panel>
            </li>
          );
        })}
      </ul>
      {acts.length === 0 && <Panel className="mt-5 text-center"><p className="text-sm text-muted-foreground">No hay actividades. Crea la primera.</p></Panel>}
    </div>
  );
}
