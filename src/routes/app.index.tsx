import { createFileRoute, Link } from "@tanstack/react-router";
import { Flame, Star, Award, Rocket, Clock, TrendingUp } from "lucide-react";
import { user, courses, challenges, activities, skills, badges, levels } from "@/lib/data";
import { Panel, Bar, Stat } from "@/components/ui-kit";
import { useApp, challengePct, coursePct } from "@/lib/app-store";
import { levelFor } from "@/lib/progress";

export const Route = createFileRoute("/app/")({
  head: () => ({ meta: [
    { title: "Mi avance — Liderazgo Valiente" }, { name: "description", content: "Resumen personal de formación, retos, habilidades y próximas actividades." },
    { property: "og:title", content: "Mi avance — Liderazgo Valiente" }, { property: "og:description", content: "Resumen personal de formación, retos y habilidades." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: Dashboard,
});

function Dashboard() {
  const app = useApp();
  const lv = levelFor(app.xp);
  const first = app.profile.name.split(" ")[0] ?? "";
  const current = courses.find((c) => { const p = coursePct(c, app.courseDone); return p > 0 && p < 100; }) ?? courses.find((c) => coursePct(c, app.courseDone) < 100) ?? courses[0]!;
  const currentPct = coursePct(current, app.courseDone);
  const nextLesson = Math.min((app.courseDone[current.id] ?? 0) + 1, current.lessons);
  const overall = Math.round(courses.reduce((a, c) => a + coursePct(c, app.courseDone), 0) / courses.length);
  const myProjects = user.projects + app.myProjects.length;
  const myChallenges = challenges.filter((c) => app.challenges[c.id]);
  return (
    <div className="space-y-6">
      <Panel className="relative overflow-hidden bg-navy p-5 text-navy-foreground sm:p-8">
        <div className="absolute inset-0 bg-grid opacity-20" />
        <div className="relative grid gap-6 md:grid-cols-[1.4fr_1fr] md:items-end">
          <div>
            <p className="text-navy-foreground/70">Hola, {first} 👋</p>
            <h1 className="mt-1 text-3xl font-bold md:text-4xl">Tu liderazgo está avanzando.</h1>
            <p className="mt-4 text-sm text-navy-foreground/70">Nivel {lv.level} · {levels[lv.level - 1]}{levels[lv.level] ? ` → siguiente: ${levels[lv.level]} (faltan ${lv.toNext} XP)` : ""}</p>
            <div className="mt-2 h-2.5 max-w-md overflow-hidden rounded-full bg-navy-foreground/15">
              <div className="h-full rounded-full bg-bright" style={{ width: `${lv.progress}%` }} />
            </div>
            {app.recommended
              ? <p className="mt-3 text-sm text-navy-foreground/80">Ruta recomendada: <b>{app.recommended}</b></p>
              : <Link to="/app/diagnostico" className="mt-3 inline-block text-sm font-semibold text-navy-foreground underline underline-offset-4">Haz tu diagnóstico y descubre tu ruta →</Link>}
          </div>
           <div className="flex items-center gap-3 md:justify-end">
            <Flame className="h-8 w-8 text-coral" />
            <div><p className="font-display text-2xl font-bold">{user.streak} días</p><p className="text-sm text-navy-foreground/70">de racha</p></div>
          </div>
        </div>
      </Panel>

      <div className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-7">
        <Stat label="Nivel" value={lv.level} icon={<Star className="h-4 w-4" />} />
        <Stat label="XP" value={app.xp.toLocaleString("es-CO")} icon={<TrendingUp className="h-4 w-4" />} />
        <Stat label="Racha" value={`🔥 ${user.streak}`} />
        <Stat label="Progreso" value={`${overall}%`} />
        <Stat label="Insignias" value={user.badges} icon={<Award className="h-4 w-4" />} />
        <Stat label="Proyectos" value={myProjects} icon={<Rocket className="h-4 w-4" />} />
        <Stat label="Horas" value={`${user.hours}h`} icon={<Clock className="h-4 w-4" />} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Panel className="lg:col-span-2">
          <p className="text-xs font-semibold uppercase tracking-widest text-primary">Continúa</p>
          <h2 className="mt-2 text-2xl font-bold">{current.title}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{current.path} · Lección {nextLesson} de {current.lessons}</p>
          <div className="mt-5 flex items-center gap-4"><Bar value={currentPct} /><span className="shrink-0 text-sm font-semibold">{currentPct}%</span></div>
          <Link to="/app/formacion" search={{ curso: current.id }} className="mt-5 inline-flex min-h-11 items-center rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-bright">{currentPct === 0 ? "Empezar curso" : "Continuar lección"}</Link>
        </Panel>
        <Panel>
          <p className="text-xs font-semibold uppercase tracking-widest text-primary">Tu próxima sesión</p>
          <p className="mt-3 text-3xl">🏛️</p>
          <h3 className="mt-2 text-lg font-bold">Concejo Simulado</h3>
          <p className="text-sm text-muted-foreground">Hoy · 6:00 PM</p>
          <Link to="/app/congreso" className="mt-5 inline-flex rounded-xl border px-4 py-2 text-sm font-semibold hover:bg-accent">Entrar a la sala</Link>
        </Panel>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Panel>
          <div className="flex items-center justify-between"><h3 className="font-bold">Mis retos</h3><Link to="/app/retos" className="text-sm font-semibold text-primary">Ver todos</Link></div>
          <div className="mt-4 space-y-4">
            {myChallenges.length === 0 && <p className="text-sm text-muted-foreground">Aún no te has unido a ningún reto.</p>}
            {myChallenges.slice(0, 3).map((c) => { const pct = challengePct(c, app.challenges[c.id]); return (
              <div key={c.id}>
                <p className="text-sm font-medium">{c.title}</p>
                <div className="mt-2 flex items-center gap-3"><Bar value={pct} /><span className="shrink-0 text-xs font-semibold text-primary">{pct === 100 ? "Entregado" : `${pct}%`}</span></div>
              </div>
            ); })}
          </div>
        </Panel>
        <Panel>
          <div className="flex items-center justify-between"><h3 className="font-bold">Habilidades</h3><Link to="/app/logros" className="text-sm font-semibold text-primary">Ver árbol</Link></div>
          <div className="mt-4 space-y-3">
            {skills.slice(0, 4).map((s) => (
              <div key={s.name}>
                <div className="flex justify-between text-sm"><span>{s.name}</span><span className="font-semibold">{s.value}</span></div>
                <Bar value={s.value} className="mt-1.5" />
              </div>
            ))}
          </div>
        </Panel>
        <Panel>
          <h3 className="font-bold">Próximas actividades</h3>
          <div className="mt-4 space-y-3">
            {activities.map((a) => (
              <div key={a.title} className="flex gap-3 rounded-xl bg-secondary p-3">
                <span className="text-xl">{a.type}</span>
                <div><p className="text-sm font-medium">{a.title}</p><p className="text-xs text-muted-foreground">{a.when}</p></div>
              </div>
            ))}
          </div>
        </Panel>
      </div>

      <Panel>
        <h3 className="font-bold">Logros recientes</h3>
        <div className="mt-4 flex flex-wrap gap-3">
          {badges.filter((b) => b.earned).slice(0, 5).map((b) => (
            <div key={b.name} className="flex items-center gap-2 rounded-full border bg-background px-4 py-2 text-sm font-semibold">{b.emoji} {b.name}</div>
          ))}
        </div>
      </Panel>
    </div>
  );
}
