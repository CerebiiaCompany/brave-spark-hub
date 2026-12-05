import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Bookmark, CalendarDays, CheckCircle2, X } from "lucide-react";
import { allies, opportunities } from "@/lib/data";
import { PageHeader, Panel, Chip, PrimaryBtn, GhostBtn } from "@/components/ui-kit";
import { useApp } from "@/lib/app-store";

export const Route = createFileRoute("/app/alianzas")({
  head: () => ({ meta: [
    { title: "Alianzas y oportunidades — Liderazgo Valiente" }, { name: "description", content: "Becas, prácticas, mentorías y financiación para jóvenes líderes." },
    { property: "og:title", content: "Alianzas y oportunidades — Liderazgo Valiente" }, { property: "og:description", content: "Becas, prácticas, mentorías y financiación para jóvenes líderes." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: Alianzas,
});

function Alianzas() {
  const app = useApp();
  const [type, setType] = useState("Todas");
  const [saved, setSaved] = useState<string[]>([]);
  const [applied, setApplied] = useState<Record<string, string>>({});
  const [form, setForm] = useState<string | null>(null);
  const [why, setWhy] = useState("");
  const types = ["Todas", "Guardadas", ...Array.from(new Set(opportunities.map((o) => o.type)))];
  const list = opportunities.filter((o) => type === "Todas" || (type === "Guardadas" ? saved.includes(o.title) : o.type === type));
  const target = opportunities.find((o) => o.title === form);
  const send = () => {
    if (!target) return;
    if (why.trim().length < 40) { toast.error("Cuéntanos tu motivación en al menos 40 caracteres"); return; }
    setApplied({ ...applied, [target.title]: why.trim() });
    app.gain(25, `Postulación enviada: ${target.title}`);
    setForm(null); setWhy("");
  };
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Red de aliados" title="Alianzas y oportunidades" desc="Becas, prácticas, mentorías y financiación para jóvenes del Centro." />
      {Object.keys(applied).length > 0 && (
        <Panel>
          <h3 className="font-bold">Mis postulaciones</h3>
          <div className="mt-3 space-y-2">
            {opportunities.filter((o) => applied[o.title]).map((o) => (
              <div key={o.title} className="grid gap-2 rounded-xl bg-secondary p-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                <div className="min-w-0"><p className="text-sm font-semibold">{o.title}</p><p className="text-xs text-muted-foreground">{o.org} · respuesta estimada tras el cierre ({o.deadline})</p></div>
                <Chip tone="warning">En revisión</Chip>
              </div>
            ))}
          </div>
        </Panel>
      )}
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">{types.map((t) => <button key={t} onClick={() => setType(t)} className={`min-h-10 shrink-0 rounded-full px-4 text-sm font-semibold ${type === t ? "bg-primary text-primary-foreground" : "border bg-background"}`}>{t}{t === "Guardadas" && saved.length > 0 ? ` (${saved.length})` : ""}</button>)}</div>
      {list.length === 0 && <Panel className="text-center text-sm text-muted-foreground">{type === "Guardadas" ? "Guarda oportunidades con el marcador para verlas aquí." : "No hay oportunidades de este tipo por ahora."}</Panel>}
      <div className="grid gap-5 md:grid-cols-2">
        {list.map((o) => (
          <Panel key={o.title} className="card-hover">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2"><Chip tone="violet">{o.type}</Chip><span className="flex items-center gap-1 text-xs text-muted-foreground"><CalendarDays className="h-3.5 w-3.5" />{o.deadline === "Abierta" ? "Convocatoria abierta" : `Cierra ${o.deadline}`}</span></div>
            <h3 className="mt-4 text-lg font-bold">{o.title}</h3>
            <p className="text-sm text-muted-foreground">{o.org}</p>
            <div className="mt-5 grid grid-cols-[minmax(0,1fr)_auto] gap-2"><PrimaryBtn disabled={!!applied[o.title]} onClick={() => { setForm(o.title); setWhy(""); }}>{applied[o.title] ? <><CheckCircle2 className="h-4 w-4" /> Postulación enviada</> : "Postularme"}</PrimaryBtn><button onClick={() => setSaved(saved.includes(o.title) ? saved.filter((x) => x !== o.title) : [...saved, o.title])} aria-label={saved.includes(o.title) ? "Quitar de guardadas" : "Guardar oportunidad"} className={`grid h-11 w-11 place-items-center rounded-xl border ${saved.includes(o.title) ? "bg-accent text-primary" : "bg-background"}`}><Bookmark className={`h-4 w-4 ${saved.includes(o.title) ? "fill-current" : ""}`} /></button></div>
          </Panel>
        ))}
      </div>
      <Panel>
        <h3 className="font-bold">Aliados</h3>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {allies.map((a) => (
            <div key={a.name} className="rounded-xl bg-secondary p-4"><p className="font-semibold">{a.name}</p><p className="text-xs text-muted-foreground">{a.type} · {a.offer}</p></div>
          ))}
        </div>
      </Panel>
      {target && (
        <div className="fixed inset-0 z-[60] flex items-end bg-navy/40 sm:items-center sm:justify-center sm:p-6" role="dialog" aria-modal="true" aria-label={`Postulación a ${target.title}`}>
          <div className="max-h-[100dvh] w-full overflow-y-auto overscroll-contain rounded-t-2xl bg-background p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:max-w-xl sm:rounded-2xl sm:p-7">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-4"><div className="min-w-0"><p className="text-xs font-bold uppercase tracking-widest text-primary">Postulación · {target.org}</p><h2 className="mt-1 break-words text-xl font-bold">{target.title}</h2></div><button onClick={() => setForm(null)} className="grid h-11 w-11 place-items-center rounded-lg hover:bg-accent" aria-label="Cerrar"><X className="h-5 w-5" /></button></div>
            <div className="mt-4 rounded-xl bg-secondary p-3 text-sm"><p className="font-semibold">{app.profile.name}</p><p className="text-xs text-muted-foreground">{app.profile.city} · {app.xp.toLocaleString("es-CO")} XP · Tu perfil y certificados se adjuntan a la postulación.</p></div>
            <label className="mt-4 block text-sm font-semibold" htmlFor="motivo">¿Por qué quieres esta oportunidad?</label>
            <textarea id="motivo" value={why} onChange={(e) => setWhy(e.target.value)} className="mt-2 h-28 w-full rounded-xl border bg-background p-3 text-sm" placeholder="Cuenta tu motivación y qué aportarías (mínimo 40 caracteres)" />
            <p className="mt-1 text-xs text-muted-foreground">{why.trim().length}/40 caracteres mínimos</p>
            <div className="mt-4 grid grid-cols-[repeat(2,minmax(0,1fr))] gap-3"><GhostBtn onClick={() => setForm(null)}>Cancelar</GhostBtn><PrimaryBtn disabled={why.trim().length < 40} onClick={send}>Enviar postulación</PrimaryBtn></div>
          </div>
        </div>
      )}
    </div>
  );
}
