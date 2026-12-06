import { createFileRoute, Link, Outlet } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  Home, BookOpen, Landmark, Building2, Rocket, Lightbulb, Trophy, Brain, Handshake, Target, Search, Map, User, BarChart3, Menu, X, Bell, Flame, ChessKnight,
} from "lucide-react";
import { Logo } from "@/components/Brand";
import { user } from "@/lib/data";
import { AppProvider, useApp } from "@/lib/app-store";
import { initials, levelFor } from "@/lib/progress";

export const Route = createFileRoute("/app")({
  head: () => ({ meta: [
    { title: "Mi Centro — Liderazgo Valiente" },
    { name: "description", content: "Espacio personal de formación, proyectos y simulaciones de liderazgo." },
    { property: "og:title", content: "Mi Centro — Liderazgo Valiente" },
    { property: "og:description", content: "Espacio personal de formación, proyectos y simulaciones de liderazgo." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" },
  ] }),
  component: AppLayout,
});

const nav = [
  { to: "/app", label: "Inicio", icon: Home },
  { to: "/app/formacion", label: "Mi formación", icon: BookOpen },
  { to: "/app/congreso", label: "Congreso / Concejo", icon: Landmark },
  { to: "/app/gobierno", label: "Laboratorio de Gobierno", icon: Building2 },
  { to: "/app/ajedrez", label: "Campeonato de Ajedrez", icon: ChessKnight },
  { to: "/app/proyectos", label: "Proyectos", icon: Rocket },
  { to: "/app/incubadora", label: "Incubadora", icon: Lightbulb },
  { to: "/app/retos", label: "Retos", icon: Target },
  { to: "/app/informacion", label: "Lab. de Información", icon: Search },
  { to: "/app/logros", label: "Mis logros", icon: Trophy },
  { to: "/app/diagnostico", label: "Diagnóstico IA", icon: Brain },
  { to: "/app/alianzas", label: "Alianzas", icon: Handshake },
  { to: "/app/territorio", label: "Territorio", icon: Map },
  { to: "/app/impacto", label: "Impacto", icon: BarChart3 },
  { to: "/app/perfil", label: "Mi perfil", icon: User },
] as const;

function AppLayout() {
  return <AppProvider><Shell /></AppProvider>;
}

function Notifications() {
  const { log, unread, set } = useApp();
  const [show, setShow] = useState(false);
  return (
    <div className="relative max-[359px]:hidden">
      <button className="relative grid h-10 w-10 shrink-0 place-items-center rounded-lg hover:bg-accent" aria-label="Notificaciones" aria-expanded={show}
        onClick={() => { setShow(!show); set({ unread: 0 }); }}>
        <Bell className="h-5 w-5 text-muted-foreground" />
        {unread > 0 && <span className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-coral px-1 text-[10px] font-bold text-primary-foreground">{unread > 9 ? "9+" : unread}</span>}
      </button>
      {show && (<>
        <div className="fixed inset-0 z-40" onClick={() => setShow(false)} />
        <div className="absolute right-0 top-12 z-50 max-h-[70dvh] w-[min(20rem,calc(100vw-1.5rem))] overflow-y-auto rounded-2xl border bg-card p-3 shadow-lift" role="region" aria-label="Actividad reciente">
          <p className="px-2 pb-2 text-sm font-bold">Tu actividad</p>
          {log.length === 0 ? <p className="px-2 pb-2 text-sm text-muted-foreground">Aún no tienes actividad en esta sesión. Completa una lección, vota o únete a un reto.</p>
            : <ul className="space-y-1">{log.map((e) => (
              <li key={e.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 rounded-xl px-2 py-2 text-sm hover:bg-secondary">
                <span className="min-w-0"><span className="block break-words font-medium">{e.text}</span><span className="text-xs text-muted-foreground">{e.time}</span></span>
                {e.xp > 0 && <span className="shrink-0 text-xs font-bold text-primary">+{e.xp} XP</span>}
              </li>))}</ul>}
        </div>
      </>)}
    </div>
  );
}

function Shell() {
  const [open, setOpen] = useState(false);
  const { xp, profile } = useApp();
  const lv = levelFor(xp);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [open]);
  return (
    <div className="flex min-h-screen bg-secondary/50">
      <aside className={`fixed inset-y-0 left-0 z-50 w-[min(16rem,88vw)] border-r bg-sidebar transition-transform lg:sticky lg:top-0 lg:h-screen lg:w-64 lg:translate-x-0 ${open ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="flex h-16 items-center justify-between px-5">
          <Logo />
          <button className="grid h-11 w-11 place-items-center rounded-lg hover:bg-sidebar-accent lg:hidden" onClick={() => setOpen(false)} aria-label="Cerrar menú"><X className="h-5 w-5" /></button>
        </div>
        <nav className="h-[calc(100dvh-4rem)] space-y-0.5 overflow-y-auto overscroll-contain px-3 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          {nav.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              activeOptions={{ exact: n.to === "/app" }}
              onClick={() => setOpen(false)}
              className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-sidebar-foreground transition hover:bg-sidebar-accent"
              activeProps={{ className: "bg-sidebar-accent text-sidebar-accent-foreground font-semibold" }}
            >
              <n.icon className="h-[18px] w-[18px]" /> {n.label}
            </Link>
          ))}
        </nav>
      </aside>
      {open && <div className="fixed inset-0 z-40 bg-navy/30 lg:hidden" onClick={() => setOpen(false)} />}
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 grid h-16 grid-cols-[auto_minmax(0,1fr)] items-center gap-2 border-b bg-background/85 px-2 backdrop-blur sm:px-5 lg:flex lg:justify-between">
          <button className="grid h-11 w-11 shrink-0 place-items-center rounded-lg hover:bg-accent lg:hidden" onClick={() => setOpen(true)} aria-label="Abrir menú"><Menu className="h-5 w-5" /></button>
          <div className="hidden text-sm text-muted-foreground lg:block">Centro para el Liderazgo Valiente Miguel Uribe Turbay</div>
          <div className="flex min-w-0 items-center justify-end gap-1 sm:gap-4">
            <span className="hidden items-center gap-1 text-sm font-semibold min-[360px]:flex"><Flame className="h-4 w-4 text-coral" />{user.streak}</span>
            <span className="truncate rounded-full bg-accent px-2 py-1 text-xs font-bold text-accent-foreground">Nv. {lv.level} · {xp.toLocaleString("es-CO")} XP</span>
            <Notifications />
            <Link to="/app/perfil" aria-label="Abrir mi perfil" className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-navy text-xs font-bold text-navy-foreground">{initials(profile.name)}</Link>
          </div>
        </header>
        <main className="mx-auto max-w-6xl overflow-x-hidden px-4 py-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-5 md:px-8 md:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
