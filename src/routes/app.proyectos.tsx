import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { useMemo } from "react";
import { ArrowLeft, ArrowRight, HandHeart, Search, ThumbsUp, Users, X } from "lucide-react";
import { projects, user } from "@/lib/data";
import { PageHeader, Panel, Chip, PrimaryBtn, GhostBtn, Bar } from "@/components/ui-kit";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useApp } from "@/lib/app-store";

export const Route = createFileRoute("/app/proyectos")({
  head: () => ({ meta: [
    { title: "Proyectos de la comunidad — Liderazgo Valiente" }, { name: "description", content: "Explora, apoya y crea proyectos liderados por jóvenes del territorio." },
    { property: "og:title", content: "Proyectos de la comunidad — Liderazgo Valiente" }, { property: "og:description", content: "Explora, apoya y crea proyectos liderados por jóvenes." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: Proyectos,
});

const cats = ["Público", "Empresarial", "Impacto", "Información"];
const emptyDraft = { title: "", problem: "", solution: "", category: "Público" };

function Proyectos() {
  const app = useApp();
  const [category, setCategory] = useState("Todos");
  const [query, setQuery] = useState("");
  const [openTitle, setOpenTitle] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState(emptyDraft);
  const all = useMemo(() => [...app.myProjects, ...projects], [app.myProjects]);
  const isMine = (p: (typeof all)[number]) => p.author === user.name || app.myProjects.includes(p);
  const liked = (t: string) => app.supported.includes(t);
  const votes = (p: (typeof all)[number]) => p.votes + (liked(p.title) ? 1 : 0);
  const toggle = (t: string) => app.set((s) => ({ supported: s.supported.includes(t) ? s.supported.filter((x) => x !== t) : [...s.supported, t] }));
  const list = all.filter((p) => (category === "Todos" || (category === "Míos" ? isMine(p) : p.category === category)) && `${p.title} ${p.desc}`.toLowerCase().includes(query.trim().toLowerCase()));
  const selected = all.find((p) => p.title === openTitle) ?? null;
  const title = draft.title.trim();
  const duplicate = all.some((p) => p.title.toLowerCase() === title.toLowerCase());
  const stepError = step === 0
    ? (title.length < 3 ? "El nombre necesita al menos 3 letras." : duplicate ? "Ya existe un proyecto con ese nombre." : draft.problem.trim().length < 20 ? "Describe el problema en al menos 20 caracteres." : null)
    : step === 1 ? (draft.solution.trim().length < 20 ? "Describe tu solución en al menos 20 caracteres." : null) : null;
  const create = () => {
    app.set((s) => ({ myProjects: [{ title, author: s.profile.name, stage: "Idea", category: draft.category, votes: 0, desc: draft.solution.trim() }, ...s.myProjects] }));
    app.gain(50, `Proyecto publicado: ${title}`);
    setCreating(false); setDraft(emptyDraft); setCategory("Míos"); setQuery("");
  };
  return (
    <div>
      <PageHeader eyebrow="Laboratorio de Proyectos" title="Proyectos de la comunidad" desc="Descubre, apoya y súmate a proyectos creados por jóvenes del territorio."
        action={<PrimaryBtn className="w-full sm:w-auto" onClick={() => { setCreating(true); setStep(0); }}>+ Nuevo proyecto</PrimaryBtn>} />
      <div className="mb-6 grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
        <label className="relative"><span className="sr-only">Buscar proyectos</span><Search className="absolute left-3 top-3 h-5 w-5 text-muted-foreground" /><Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar por nombre o propósito" className="h-11 pl-10" /></label>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">{["Todos", "Míos", ...cats].map((c) => <button key={c} onClick={() => setCategory(c)} className={`min-h-11 shrink-0 rounded-full px-4 text-sm font-semibold ${category === c ? "bg-primary text-primary-foreground" : "border bg-background"}`}>{c}</button>)}</div>
      </div>
      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {list.map((p) => (
          <Panel key={p.title} className="card-hover flex flex-col">
            <div className="flex flex-wrap gap-2"><Chip>{p.category}</Chip><Chip tone="success">{p.stage}</Chip>{isMine(p) && <Chip tone="gold">Tu proyecto</Chip>}</div>
            <h3 className="mt-4 text-lg font-bold">{p.title}</h3>
            <p className="mt-2 flex-1 text-sm text-muted-foreground">{p.desc}</p>
            <button onClick={() => setOpenTitle(p.title)} className="mt-4 min-h-9 text-left text-sm font-semibold text-primary">Ver ficha del proyecto →</button>
            <div className="mt-4 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-t pt-4">
              <span className="truncate text-sm font-medium">{p.author}</span>
              <button onClick={() => toggle(p.title)} aria-pressed={liked(p.title)} aria-label={`Apoyar ${p.title}`} className={`flex min-h-9 items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold ${liked(p.title) ? "bg-primary text-primary-foreground" : "bg-secondary"}`}>
                <ThumbsUp className="h-3.5 w-3.5" /> {votes(p)}
              </button>
            </div>
          </Panel>
        ))}
      </div>
      {list.length === 0 && <Panel className="text-center"><p className="font-semibold">{category === "Míos" && !query ? "Aún no has publicado proyectos." : "No encontramos proyectos con esos filtros."}</p><GhostBtn className="mt-4" onClick={() => { setCategory("Todos"); setQuery(""); }}>Ver todos</GhostBtn></Panel>}
      {selected && <div className="fixed inset-0 z-[60] flex items-end bg-navy/40 sm:items-center sm:justify-center sm:p-6" role="dialog" aria-modal="true" aria-label={`Ficha de ${selected.title}`}>
        <div className="max-h-[100dvh] w-full overflow-y-auto overscroll-contain rounded-t-2xl bg-background p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:max-h-[92vh] sm:max-w-2xl sm:rounded-2xl sm:p-7">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-4"><div className="min-w-0"><div className="flex flex-wrap gap-2"><Chip>{selected.category}</Chip><Chip tone="success">{selected.stage}</Chip></div><h2 className="mt-3 break-words text-2xl font-bold">{selected.title}</h2><p className="mt-1 text-sm text-muted-foreground">Por {selected.author}</p></div><button onClick={() => setOpenTitle(null)} className="grid h-11 w-11 place-items-center rounded-lg hover:bg-accent" aria-label="Cerrar"><X className="h-5 w-5" /></button></div>
          <p className="mt-4 text-muted-foreground">{selected.desc}</p>
          <div className="mt-6 grid grid-cols-[repeat(2,minmax(0,1fr))] gap-3"><div className="min-w-0 rounded-xl bg-secondary p-3 sm:p-4"><Users className="h-5 w-5 text-primary" /><p className="mt-2 break-words font-bold">{app.myProjects.includes(selected) ? "1 integrante" : "6 integrantes"}</p><p className="text-xs text-muted-foreground">Equipo abierto</p></div><div className="min-w-0 rounded-xl bg-secondary p-3 sm:p-4"><ThumbsUp className="h-5 w-5 text-primary" /><p className="mt-2 break-words font-bold">{votes(selected)} apoyos</p><p className="text-xs text-muted-foreground">Comunidad</p></div></div>
          <h3 className="mt-6 font-bold">Necesitamos apoyo en</h3><div className="mt-3 flex flex-wrap gap-2"><Chip tone="violet">Comunicación</Chip><Chip tone="gold">Validación</Chip><Chip tone="success">Alianzas</Chip></div>
          {isMine(selected) ? (
            <div className="mt-7 grid gap-3"><p className="text-sm text-muted-foreground">Este es tu proyecto. Llévalo a la Incubadora para avanzar por etapas con mentores.</p><Link to="/app/incubadora" className="inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-bright">Trabajarlo en la Incubadora</Link></div>
          ) : (
            <div className="mt-7 grid gap-3 sm:grid-cols-2">
              <PrimaryBtn disabled={app.collab.includes(selected.title)} onClick={() => { app.set((s) => ({ collab: [...s.collab, selected.title] })); app.gain(15, `Solicitud para colaborar en ${selected.title}`); }}><HandHeart className="h-4 w-4" /> {app.collab.includes(selected.title) ? "Solicitud enviada" : "Quiero colaborar"}</PrimaryBtn>
              <GhostBtn onClick={() => toggle(selected.title)}><ThumbsUp className="h-4 w-4" /> {liked(selected.title) ? "Quitar mi apoyo" : "Apoyar proyecto"}</GhostBtn>
            </div>
          )}
        </div>
      </div>}
      {creating && <div className="fixed inset-0 z-[60] flex items-end bg-navy/40 sm:items-center sm:justify-center sm:p-6" role="dialog" aria-modal="true" aria-label="Crear proyecto">
        <div className="max-h-[100dvh] w-full overflow-y-auto overscroll-contain rounded-t-2xl bg-background p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:max-h-[92vh] sm:max-w-2xl sm:rounded-2xl sm:p-7">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-4"><div><p className="text-xs font-bold uppercase tracking-widest text-primary">Paso {step + 1} de 3</p><h2 className="mt-1 text-2xl font-bold">Crea tu proyecto</h2></div><button onClick={() => setCreating(false)} className="grid h-11 w-11 place-items-center rounded-lg hover:bg-accent" aria-label="Cerrar"><X className="h-5 w-5" /></button></div>
          <Bar value={((step + 1) / 3) * 100} className="mt-5" />
          {step === 0 && <div className="mt-6 space-y-4"><label className="block text-sm font-semibold">Nombre del proyecto<Input className="mt-2" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="Ej. Jóvenes por el agua" /></label><label className="block text-sm font-semibold">Problema que quieres resolver<Textarea className="mt-2" value={draft.problem} onChange={(e) => setDraft({ ...draft, problem: e.target.value })} placeholder="Describe a quién afecta y por qué importa" /></label></div>}
          {step === 1 && <div className="mt-6 space-y-4"><label className="block text-sm font-semibold">Tu solución<Textarea className="mt-2" value={draft.solution} onChange={(e) => setDraft({ ...draft, solution: e.target.value })} placeholder="¿Qué harás de manera diferente?" /></label><div><p className="text-sm font-semibold">Categoría</p><div className="mt-2 grid grid-cols-2 gap-2">{cats.map((c) => <button key={c} onClick={() => setDraft({ ...draft, category: c })} className={`min-h-11 rounded-xl border text-sm font-semibold ${draft.category === c ? "border-primary bg-accent" : ""}`}>{c}</button>)}</div></div></div>}
          {step === 2 && <div className="mt-6 rounded-xl bg-secondary p-5"><Chip>{draft.category}</Chip><h3 className="mt-3 break-words text-xl font-bold">{title}</h3><p className="mt-3 text-sm"><strong>Problema:</strong> {draft.problem}</p><p className="mt-2 text-sm"><strong>Solución:</strong> {draft.solution}</p><p className="mt-4 text-xs text-muted-foreground">Se publicará en etapa «Idea» y la comunidad podrá apoyarlo.</p></div>}
          {stepError && <p className="mt-4 text-xs text-muted-foreground" role="status">{stepError}</p>}
          <div className="mt-5 grid grid-cols-[repeat(2,minmax(0,1fr))] gap-3"><GhostBtn disabled={step === 0} onClick={() => setStep(step - 1)}><ArrowLeft className="h-4 w-4" /> Atrás</GhostBtn><PrimaryBtn disabled={stepError !== null} onClick={() => { if (step < 2) setStep(step + 1); else create(); }}>{step === 2 ? "Publicar proyecto" : <>Siguiente <ArrowRight className="h-4 w-4" /></>}</PrimaryBtn></div>
        </div>
      </div>}
    </div>
  );
}
