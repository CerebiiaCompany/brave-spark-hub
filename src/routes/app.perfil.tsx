import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Award, BookOpen, CalendarDays, Edit3, FileCheck2, MapPin } from "lucide-react";
import { toast } from "sonner";
import { Link } from "@tanstack/react-router";
import { user, badges, skills, projects, courses, levels } from "@/lib/data";
import { useApp } from "@/lib/app-store";
import { initials, levelFor } from "@/lib/progress";
import { Panel, Bar, Chip, GhostBtn, PrimaryBtn } from "@/components/ui-kit";
import { CertificateModal, certData } from "@/components/Certificate";
import type { Course } from "@/lib/course-content";

export const Route = createFileRoute("/app/perfil")({
  head: () => ({ meta: [
    { title: "Mi perfil de liderazgo — Liderazgo Valiente" }, { name: "description", content: "Trayectoria, habilidades, proyectos y evidencias del perfil de liderazgo." },
    { property: "og:title", content: "Mi perfil de liderazgo — Liderazgo Valiente" }, { property: "og:description", content: "Trayectoria, habilidades, proyectos y evidencias de liderazgo." },
    { property: "og:type", content: "profile" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: Perfil,
});

function Perfil() {
  const app = useApp();
  const lv = levelFor(app.xp);
  const [cert, setCert] = useState<Course | null>(null);
  const [edit, setEdit] = useState<{ name: string; city: string; bio: string } | null>(null);
  const approved = courses.filter((c) => (app.courseDone[c.id] ?? 0) >= c.lessons);
  const mine = [...app.myProjects, ...projects.filter((p) => p.author === user.name)];
  const delivered = Object.values(app.challenges).filter((w) => w.submitted).length;
  const save = () => {
    if (!edit) return;
    if (edit.name.trim().length < 3) { toast.error("Escribe tu nombre completo"); return; }
    app.set({ profile: { name: edit.name.trim(), city: edit.city.trim() || app.profile.city, bio: edit.bio.trim() } });
    setEdit(null); toast.success("Perfil actualizado. Tus certificados usarán este nombre.");
  };
  const sharePortfolio = async () => {
    const text = `${app.profile.name} — ${user.role}, ${app.profile.city}. Nivel ${lv.level} (${levels[lv.level - 1]}), ${app.xp.toLocaleString("es-CO")} XP, ${approved.length} certificado(s) y ${mine.length} proyecto(s) en el Centro para el Liderazgo Valiente.`;
    try {
      if (navigator.share) await navigator.share({ title: "Mi portafolio de liderazgo", text });
      else { await navigator.clipboard.writeText(text); toast.success("Resumen de tu portafolio copiado"); }
    } catch { /* cancelado */ }
  };
  return (
    <div className="space-y-6">
      <Panel className="overflow-hidden p-0">
        <div className="h-28 bg-gradient-to-r from-primary/20 via-primary/8 to-transparent bg-grid" />
        <div className="px-4 pb-6 sm:px-6">
          <div className="-mt-10 flex flex-col gap-4 sm:flex-row sm:items-end">
            <div className="grid h-20 w-20 shrink-0 place-items-center rounded-2xl border-4 border-card bg-primary font-display text-2xl font-bold text-primary-foreground">{initials(app.profile.name)}</div>
            <div className="min-w-0 flex-1 pb-1">
              <h1 className="break-words text-2xl font-bold">{app.profile.name}</h1>
              <p className="mt-1 flex items-center gap-1 text-sm text-muted-foreground"><MapPin className="h-4 w-4 shrink-0" /> <span className="min-w-0 truncate">{user.role} · {app.profile.city}</span></p>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2 sm:pl-24"><Chip>Nivel {lv.level} · {levels[lv.level - 1]}</Chip><Chip tone="gold">{app.xp.toLocaleString("es-CO")} XP</Chip><GhostBtn className="w-full sm:ml-auto sm:w-auto" onClick={() => setEdit({ ...app.profile })}><Edit3 className="h-4 w-4" /> Editar perfil</GhostBtn></div>
        </div>
      </Panel>
      <div className="grid gap-6 lg:grid-cols-3">
        <Panel className="lg:col-span-2">
          <h3 className="font-bold">Sobre mí</h3>
          {edit ? (
            <div className="mt-3 space-y-3">
              <label className="block text-sm font-semibold">Nombre completo<input value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} className="mt-1 min-h-11 w-full rounded-xl border bg-background px-3 text-sm font-normal" /></label>
              <label className="block text-sm font-semibold">Ciudad<input value={edit.city} onChange={(e) => setEdit({ ...edit, city: e.target.value })} className="mt-1 min-h-11 w-full rounded-xl border bg-background px-3 text-sm font-normal" /></label>
              <label className="block text-sm font-semibold">Sobre mí<textarea value={edit.bio} onChange={(e) => setEdit({ ...edit, bio: e.target.value })} className="mt-1 h-24 w-full rounded-xl border bg-background p-3 text-sm font-normal" /></label>
              <div className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-2 sm:flex"><PrimaryBtn onClick={save}>Guardar cambios</PrimaryBtn><GhostBtn onClick={() => setEdit(null)}>Cancelar</GhostBtn></div>
            </div>
          ) : <p className="mt-2 text-sm text-muted-foreground">{app.profile.bio || "Aún no has escrito tu presentación."}</p>}
          <h3 className="mt-6 font-bold">Proyectos</h3>
          <div className="mt-3 space-y-2">
            {mine.map((p) => <div key={p.title} className="rounded-xl bg-secondary p-3 text-sm font-semibold">{p.title} · <span className="font-normal text-muted-foreground">{p.stage}</span></div>)}
          </div>
          <h3 className="mt-6 flex items-center gap-2 font-bold"><FileCheck2 className="h-5 w-5 text-primary" /> Certificados</h3>
          <div className="mt-3 space-y-2">
            {approved.length === 0 && <p className="text-sm text-muted-foreground">Aprueba un curso para obtener tu primer certificado. <Link to="/app/formacion" className="font-semibold text-primary">Ir a Mi formación</Link></p>}
            {approved.map((c) => { const d = certData(c, app.profile.name); return (
              <div key={c.id} className="grid gap-3 rounded-xl border p-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                <div className="min-w-0"><p className="text-sm font-semibold">🎓 {c.title}</p><p className="text-xs text-muted-foreground">{c.hours} h · {d.date} · <span className="font-mono">{d.code}</span></p></div>
                <GhostBtn onClick={() => setCert(c)}>Ver, descargar o compartir</GhostBtn>
              </div>); })}
          </div>
          {cert && <CertificateModal course={cert} onClose={() => setCert(null)} />}
        </Panel>
        <Panel>
          <h3 className="font-bold">Habilidades principales</h3>
          <div className="mt-4 space-y-3">
            {[...skills].sort((a, b) => b.value - a.value).slice(0, 5).map((s) => (
              <div key={s.name}><div className="flex justify-between text-sm"><span>{s.name}</span><span className="font-semibold">{s.value}</span></div><Bar value={s.value} className="mt-1" /></div>
            ))}
          </div>
          <h3 className="mt-6 font-bold">Insignias</h3>
          <div className="mt-3 flex flex-wrap gap-2 text-2xl">{badges.filter((b) => b.earned).map((b) => <span key={b.name} title={b.name}>{b.emoji}</span>)}</div>
        </Panel>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel><h3 className="flex items-center gap-2 font-bold"><CalendarDays className="h-5 w-5 text-primary" /> Actividad reciente</h3><div className="mt-4 space-y-3">{app.log.length === 0 && <p className="text-sm text-muted-foreground">Lo que hagas en la plataforma (lecciones, votos, retos, proyectos) aparecerá aquí.</p>}{app.log.slice(0, 5).map((e) => <div key={e.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 rounded-xl bg-secondary p-3"><div className="min-w-0"><p className="break-words text-sm font-semibold">{e.text}</p><p className="text-xs text-muted-foreground">Hoy · {e.time}</p></div>{e.xp > 0 && <span className="text-xs font-bold text-primary">+{e.xp} XP</span>}</div>)}</div></Panel>
        <Panel><h3 className="flex items-center gap-2 font-bold"><Award className="h-5 w-5 text-primary" /> Evidencias de liderazgo</h3><div className="mt-4 grid gap-3 min-[360px]:grid-cols-2"><div className="min-w-0 rounded-xl bg-secondary p-4"><BookOpen className="h-5 w-5 text-primary" /><p className="mt-2 text-2xl font-bold">{7 + delivered}</p><p className="break-words text-xs text-muted-foreground">entregas verificadas</p></div><div className="min-w-0 rounded-xl bg-secondary p-4"><FileCheck2 className="h-5 w-5 text-primary" /><p className="mt-2 text-2xl font-bold">{approved.length}</p><p className="break-words text-xs text-muted-foreground">certificados</p></div></div><GhostBtn className="mt-4 w-full" onClick={() => { void sharePortfolio(); }}>Compartir portafolio</GhostBtn></Panel>
      </div>
    </div>
  );
}
