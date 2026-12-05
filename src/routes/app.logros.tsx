import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Flame, LockKeyhole, TrendingUp } from "lucide-react";
import { badges, skills, levels, user, demoUsers } from "@/lib/data";
import { PageHeader, Panel, Bar, Chip } from "@/components/ui-kit";
import { useApp } from "@/lib/app-store";
import { levelFor } from "@/lib/progress";

export const Route = createFileRoute("/app/logros")({
  head: () => ({ meta: [
    { title: "Mis logros — Liderazgo Valiente" }, { name: "description", content: "Niveles, insignias, habilidades y ranking de la experiencia de liderazgo." },
    { property: "og:title", content: "Mis logros — Liderazgo Valiente" }, { property: "og:description", content: "Niveles, insignias, habilidades y ranking de liderazgo." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: Logros,
});

const tone: Record<string, string> = {
  gold: "bg-gold/20", warning: "bg-warning/15", success: "bg-success/15", primary: "bg-accent", coral: "bg-coral/15", violet: "bg-violet/15", muted: "bg-secondary grayscale opacity-50",
};

function Logros() {
  const app = useApp();
  const lv = levelFor(app.xp);
  const gained = app.xp - user.xp;
  const ranking = demoUsers.map((u) => (u.name === user.name ? { ...u, name: app.profile.name, xp: app.xp, me: true } : { ...u, me: false })).sort((a, b) => b.xp - a.xp);
  const [filter, setFilter] = useState("Todas");
  const visible = badges.filter((b) => filter === "Todas" || (filter === "Obtenidas" ? b.earned : !b.earned));
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Gamificación" title="Mis logros" desc={`${user.badges} insignias · Nivel ${lv.level} · ${app.xp.toLocaleString("es-CO")} XP`} />
      <Panel>
        <h3 className="font-bold">Niveles</h3>
        <div className="mt-5 flex gap-2 overflow-x-auto pb-2 sm:grid sm:grid-cols-4 sm:overflow-visible">
          {levels.map((l, i) => (
            <div key={l} className={`min-w-[120px] rounded-xl border p-3 text-center sm:min-w-0 ${i + 1 === lv.level ? "border-primary bg-accent" : i + 1 < lv.level ? "bg-secondary" : "opacity-50"}`}>
              <p className="font-display text-lg font-bold">{i + 1}</p><p className="text-xs font-medium">{l}</p>
            </div>
          ))}
        </div>
      </Panel>
      <div className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-3 sm:gap-4 md:grid-cols-3"><Panel><Flame className="h-5 w-5 text-coral" /><p className="mt-2 text-2xl font-bold">{user.streak} días</p><p className="text-xs text-muted-foreground">racha activa</p></Panel><Panel><TrendingUp className="h-5 w-5 text-primary" /><p className="mt-2 text-2xl font-bold">+{480 + gained}</p><p className="text-xs text-muted-foreground">XP esta semana</p></Panel><Panel className="col-span-2 md:col-span-1"><LockKeyhole className="h-5 w-5 text-violet" /><p className="mt-2 text-2xl font-bold">{lv.toNext > 0 ? `${lv.toNext} XP` : "Nivel máximo"}</p><p className="text-xs text-muted-foreground">{lv.toNext > 0 ? `para el nivel ${lv.level + 1}` : "¡Eres Líder Valiente!"}</p><Bar value={lv.progress} className="mt-3" /></Panel></div>
      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <Panel>
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"><h3 className="font-bold">Insignias</h3><div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">{["Todas","Obtenidas","Pendientes"].map((f) => <button key={f} onClick={() => setFilter(f)} className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold ${filter === f ? "bg-primary text-primary-foreground" : "bg-secondary"}`}>{f}</button>)}</div></div>
          <div className="mt-5 grid grid-cols-[repeat(2,minmax(0,1fr))] gap-3 sm:grid-cols-3 md:grid-cols-4">
            {visible.map((b) => (
              <div key={b.name} className={`card-hover rounded-2xl p-4 text-center ${tone[b.tone]}`}>
                <p className="text-3xl">{b.emoji}</p>
                <p className="mt-2 text-sm font-bold">{b.name}</p>
                 <p className="text-xs text-muted-foreground">{b.desc}</p>{!b.earned && <Chip tone="violet">Pendiente</Chip>}
              </div>
            ))}
          </div>
        </Panel>
        <Panel>
          <h3 className="font-bold">Ranking semanal</h3>
          <ol className="mt-4 space-y-2">
            {ranking.map((u, i) => (
              <li key={u.name} className={`flex items-center gap-3 rounded-xl p-3 ${u.me ? "bg-accent" : ""}`}>
                <span className="w-6 font-display font-bold">{["🥇", "🥈", "🥉"][i] ?? i + 1}</span>
                <div className="min-w-0 flex-1"><p className="text-sm font-semibold">{u.name}{u.me ? " (tú)" : ""}</p><p className="text-xs text-muted-foreground">{u.role} · {u.city}</p></div>
                <span className="text-sm font-bold text-primary">{u.xp.toLocaleString("es-CO")}</span>
              </li>
            ))}
          </ol>
        </Panel>
      </div>
      <Panel>
        <h3 className="font-bold">Árbol de habilidades</h3>
        <div className="mt-5 grid gap-5 md:grid-cols-2">
          {skills.map((s) => (
            <div key={s.name}>
              <div className="flex justify-between text-sm"><span className="font-medium">{s.name}</span><span className="font-bold">{s.value}/100</span></div>
              <Bar value={s.value} className="mt-2" />
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}
