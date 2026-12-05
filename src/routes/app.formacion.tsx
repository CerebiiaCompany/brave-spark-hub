import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Award, BookOpen, CheckCircle2, ChevronLeft, Clock, Download, FileText, Lightbulb, LockKeyhole, PlayCircle, X } from "lucide-react";
import { courses, paths } from "@/lib/data";
import { lessonsFor, downloadResourcePdf, type Course } from "@/lib/course-content";
import { CertificateModal } from "@/components/Certificate";
import { PageHeader, Panel, Bar, Chip, PrimaryBtn, GhostBtn } from "@/components/ui-kit";
import { useApp, coursePct } from "@/lib/app-store";

export const Route = createFileRoute("/app/formacion")({
  head: () => ({ meta: [
    { title: "Mi formación — Liderazgo Valiente" }, { name: "description", content: "Rutas, cursos y lecciones para fortalecer capacidades de liderazgo." },
    { property: "og:title", content: "Mi formación — Liderazgo Valiente" }, { property: "og:description", content: "Rutas, cursos y lecciones para fortalecer capacidades de liderazgo." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  validateSearch: (s: Record<string, unknown>): { curso?: string; ruta?: string } => ({
    ...(typeof s["curso"] === "string" ? { curso: s["curso"] } : {}),
    ...(typeof s["ruta"] === "string" ? { ruta: s["ruta"] } : {}),
  }),
  component: Formacion,
});

function Formacion() {
  const { curso, ruta } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { courseDone, recommended } = useApp();
  const filters = ["Todas", "Líder Público", "Líder Empresarial", "Líder de Impacto", "Transversal"];
  const filter = ruta && filters.includes(ruta) ? ruta : "Todas";
  const selected = courses.find((c) => c.id === curso) ?? null;
  const [cert, setCert] = useState<Course | null>(null);
  const keep = filter === "Todas" ? {} : { ruta: filter };
  const open = (id: string) => navigate({ to: ".", search: { ...keep, curso: id } });
  const list = filter === "Todas" ? courses : courses.filter((c) => c.path === filter);
  return (
    <div>
      <PageHeader eyebrow="Rutas y cursos" title="Mi formación" desc="Aprende a tu ritmo. Cada lección suma XP y, al aprobar un curso, obtienes tu certificado." />
      <div className="mb-8 grid gap-4 md:grid-cols-3">
        {paths.map((p) => {
          const mine = courses.filter((c) => c.path === p.title);
          const avg = mine.length ? Math.round(mine.reduce((a, c) => a + coursePct(c, courseDone), 0) / mine.length) : 0;
          return (
            <button key={p.id} onClick={() => navigate({ to: ".", search: { ruta: p.title } })} className="text-left">
              <Panel className={`card-hover h-full ${filter === p.title ? "border-primary ring-2 ring-primary/30" : ""}`}>
                <div className="flex items-center gap-3"><span className="text-3xl">{p.emoji}</span><h3 className="min-w-0 text-lg font-bold">{p.title}</h3></div>
                {recommended === p.title && <div className="mt-2"><Chip tone="success">Recomendada para ti</Chip></div>}
                <p className="mt-3 text-sm text-muted-foreground">{mine.length} cursos disponibles · {avg}% de avance</p>
                <Bar value={avg} className="mt-3" />
              </Panel>
            </button>
          );
        })}
      </div>
      <div className="-mx-4 mb-5 flex gap-2 overflow-x-auto px-4 pb-2 sm:mx-0 sm:flex-wrap sm:px-0">
        {filters.map((f) => (
          <button key={f} onClick={() => navigate({ to: ".", search: f === "Todas" ? {} : { ruta: f } })} className={`min-h-10 shrink-0 rounded-full px-4 py-1.5 text-sm font-semibold ${filter === f ? "bg-primary text-primary-foreground" : "border bg-background hover:bg-accent"}`}>{f}</button>
        ))}
      </div>
      <div className="grid gap-5 md:grid-cols-2">
        {list.map((c) => {
          const pct = coursePct(c, courseDone);
          return (
            <Panel key={c.id} className="card-hover flex flex-col">
              <div className="flex flex-wrap gap-2"><Chip>{c.path}</Chip><Chip tone="gold">{c.level}</Chip>{pct === 100 && <Chip tone="success">✓ Aprobado</Chip>}</div>
              <h3 className="mt-4 text-xl font-bold">{c.title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{courseDone[c.id] ?? 0} de {c.lessons} lecciones · {c.hours} horas</p>
              <div className="mt-5 flex items-center gap-3"><Bar value={pct} /><span className="shrink-0 text-sm font-semibold">{pct}%</span></div>
              <div className="mt-5 flex flex-col gap-2 sm:flex-row">
                <PrimaryBtn className="w-full sm:w-auto" onClick={() => open(c.id)}>
                  {pct === 0 ? "Empezar" : pct === 100 ? "Repasar" : "Continuar"}
                </PrimaryBtn>
                {pct === 100 && <GhostBtn className="w-full sm:w-auto" onClick={() => setCert(c)}><Award className="h-4 w-4" /> Certificado</GhostBtn>}
              </div>
            </Panel>
          );
        })}
      </div>
      {selected && <CourseViewer key={selected.id} course={selected} onClose={() => navigate({ to: ".", search: keep })} onCert={() => setCert(selected)} />}
      {cert && <CertificateModal course={cert} onClose={() => setCert(null)} />}
    </div>
  );
}

function CourseViewer({ course, onClose, onCert }: { course: Course; onClose: () => void; onCert: () => void }) {
  const { courseDone, set, gain } = useApp();
  const lessons = useMemo(() => lessonsFor(course), [course]);
  const done = Math.min(courseDone[course.id] ?? 0, course.lessons);
  const [cur, setCur] = useState(Math.min(done, course.lessons - 1));
  const [tab, setTab] = useState<"notas" | "lectura" | "recursos">("notas");
  const [pick, setPick] = useState<number | null>(null);
  const l = lessons[cur]!;
  const finished = done >= course.lessons;
  const review = cur < done;
  const complete = () => {
    if (!review) {
      if (pick !== l.question.answer) { toast.error("Respuesta incorrecta. Repasa las notas clave e inténtalo de nuevo."); return; }
      set((s) => ({ courseDone: { ...s.courseDone, [course.id]: cur + 1 } }));
      gain(20, `Lección completada: ${l.title}`);
      if (cur + 1 >= course.lessons) gain(100, `Curso aprobado: ${course.title}`);
    }
    setPick(null);
    if (cur + 1 < course.lessons) setCur(cur + 1);
  };
  return (
    <div className="fixed inset-0 z-[60] flex items-end bg-navy/40 sm:items-center sm:justify-center sm:p-6" role="dialog" aria-modal="true" aria-label={`Curso ${course.title}`}>
      <div className="max-h-[100dvh] w-full overflow-y-auto overscroll-contain rounded-t-2xl bg-background p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-lift sm:max-h-[94vh] sm:max-w-6xl sm:rounded-2xl sm:p-6">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-4">
          <div className="min-w-0"><Chip>{course.path}</Chip><h2 className="mt-2 text-xl font-bold sm:text-2xl">{course.title}</h2><p className="mt-1 text-sm text-muted-foreground">{course.lessons} lecciones · {course.hours} horas · +{course.lessons * 20} XP</p></div>
          <button onClick={onClose} className="grid h-11 w-11 place-items-center rounded-lg hover:bg-accent" aria-label="Cerrar curso"><X className="h-5 w-5" /></button>
        </div>
        <div className="mt-4 flex items-center gap-3"><Bar value={(done / course.lessons) * 100} /><span className="text-sm font-bold">{done}/{course.lessons}</span></div>
        {finished && (
          <div className="mt-4 flex flex-col gap-3 rounded-xl border border-success/40 bg-success/10 p-4 sm:flex-row sm:items-center">
            <Award className="h-7 w-7 text-success" /><p className="flex-1 text-sm font-semibold">Aprobaste el curso. Descarga tu certificado oficial con código de verificación.</p>
            <PrimaryBtn onClick={onCert}>Ver certificado</PrimaryBtn>
          </div>
        )}
        <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="min-w-0">
            <video key={cur} src={l.video} controls playsInline className="aspect-video w-full rounded-xl bg-navy" aria-label={`Video: ${l.title}`} />
            <p className="mt-1 text-xs text-muted-foreground">Material audiovisual sobre liderazgo público y participación ciudadana.</p>
            <h3 className="mt-4 text-lg font-bold">{cur + 1}. {l.title}</h3>
            <div className="mt-3 flex gap-2 overflow-x-auto">
              {([["notas", "Notas clave", Lightbulb], ["lectura", "Lectura", BookOpen], ["recursos", "Recursos PDF", FileText]] as const).map(([k, label, Icon]) => (
                <button key={k} onClick={() => setTab(k)} className={`flex min-h-10 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold ${tab === k ? "bg-primary text-primary-foreground" : "border hover:bg-accent"}`}><Icon className="h-4 w-4" />{label}</button>
              ))}
            </div>
            <div className="mt-4 rounded-xl border p-4">
              {tab === "notas" && <ul className="space-y-2">{l.keyNotes.map((n) => <li key={n} className="flex gap-2 text-sm"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />{n}</li>)}</ul>}
              {tab === "lectura" && <article className="space-y-4">{l.reading.map((s) => <section key={s.heading}><h4 className="font-bold">{s.heading}</h4><p className="mt-1 text-sm leading-relaxed text-muted-foreground">{s.body}</p></section>)}</article>}
              {tab === "recursos" && <div className="space-y-2">{l.resources.map((r) => (
                <div key={r.name} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 rounded-lg bg-secondary p-3 sm:gap-3">
                  <FileText className="h-5 w-5 text-coral" /><div className="min-w-0"><p className="truncate text-sm font-semibold">{r.name}</p><p className="text-xs text-muted-foreground">PDF · {r.pages} págs.</p></div>
                  <GhostBtn onClick={() => downloadResourcePdf(course.title, l, r.name)} aria-label={`Descargar ${r.name}`}><Download className="h-4 w-4" /></GhostBtn>
                </div>))}</div>}
            </div>
            <div className="mt-4 rounded-xl bg-secondary p-4">
              <p className="text-sm font-bold">Pregunta de comprensión</p><p className="mt-1 text-sm">{l.question.q}</p>
              <div className="mt-3 space-y-2">{l.question.options.map((o, i) => <button key={o} onClick={() => setPick(i)} className={`w-full rounded-lg border p-3 text-left text-sm ${pick === i ? "border-primary bg-accent font-semibold" : "bg-background"}`}>{o}</button>)}</div>
              {review && <p className="mt-3 text-xs font-semibold text-success">✓ Ya completaste esta lección.</p>}
              <PrimaryBtn className="mt-3 w-full sm:w-auto" onClick={complete} disabled={review ? cur + 1 >= course.lessons : pick === null}>{review ? "Siguiente lección" : cur + 1 >= course.lessons ? "Completar y aprobar el curso" : "Completar lección"}</PrimaryBtn>
            </div>
          </div>
          <div>
            <h3 className="font-bold">Contenido del curso</h3>
            <div className="mt-3 max-h-[60vh] space-y-2 overflow-y-auto pr-1">
              {lessons.map((x, i) => (
                <button key={i} disabled={i > done} onClick={() => { setCur(i); setPick(null); }} className={`grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-xl border p-3 text-left disabled:opacity-60 ${i === cur ? "border-primary bg-accent" : "bg-background"}`}>
                  {i < done ? <CheckCircle2 className="h-5 w-5 text-success" /> : i === done ? <PlayCircle className="h-5 w-5 text-primary" /> : <LockKeyhole className="h-4 w-4 text-muted-foreground" />}
                  <span className="min-w-0 break-words text-sm font-medium">{i + 1}. {x.title}</span>
                  <span className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground"><Clock className="h-3 w-3" />{x.minutes}m</span>
                </button>
              ))}
            </div>
            <GhostBtn className="mt-3 w-full" onClick={onClose}><ChevronLeft className="h-4 w-4" /> Volver a cursos</GhostBtn>
          </div>
        </div>
      </div>
    </div>
  );
}
