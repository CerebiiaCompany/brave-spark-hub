// Campeonato de ajedrez: bienvenida con inicio de sesión, lista de campeonatos y pantalla para crear uno.
import { useState } from "react";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { ArrowLeft, ArrowRight, ChessKing, ChessKnight, ChessQueen, ChessRook, Plus, Swords, Trophy, Users } from "lucide-react";
import { Bar, Chip, GhostBtn, PageHeader, Panel, PrimaryBtn } from "@/components/ui-kit";
import { lovable } from "@/integrations/lovable";
import { useAuth } from "@/lib/auth";
import { useChessLobby, type LobbyItem } from "@/lib/chess-data";
import { createChessTournament, joinChessTournament } from "@/lib/chess.functions";
import { CLOCK_MS, SIZES } from "@/lib/chess-tournament";

export const STATUS_CHIP: Record<string, { label: string; tone: "accent" | "success" | "warning" | "gold" | "violet" }> = {
  inscripcion: { label: "Inscripciones abiertas", tone: "success" }, grupos: { label: "Clasificatorios", tone: "accent" },
  semifinal: { label: "Semifinales", tone: "violet" }, final: { label: "Final", tone: "warning" }, terminado: { label: "Finalizado", tone: "gold" },
};

/** Tablero decorativo con las fases del campeonato. */
function HeroArt() {
  return (
    <div className="relative grid aspect-square w-full max-w-sm grid-cols-8 overflow-hidden rounded-3xl border-8 border-navy shadow-lift" aria-hidden="true">
      {Array.from({ length: 64 }, (_, i) => <span key={i} className={(Math.floor(i / 8) + i) % 2 === 0 ? "bg-[#e9eefb]" : "bg-[#5a7bc4]"} />)}
      <ChessKing className="absolute left-[9%] top-[10%] h-[22%] w-[22%] text-navy drop-shadow-lg" strokeWidth={1.5} />
      <ChessQueen className="absolute right-[10%] top-[34%] h-[22%] w-[22%] text-white drop-shadow-lg" strokeWidth={1.5} />
      <ChessKnight className="absolute bottom-[9%] left-[34%] h-[24%] w-[24%] text-white drop-shadow-lg" strokeWidth={1.5} />
      <ChessRook className="absolute bottom-[34%] left-[9%] h-[20%] w-[20%] text-navy drop-shadow-lg" strokeWidth={1.5} />
      <span className="absolute bottom-3 right-3 grid h-16 w-16 place-items-center rounded-full bg-gold text-navy shadow-lift"><Trophy className="h-8 w-8" /></span>
    </div>
  );
}

const FORMAT = [
  ["Inscripción", "Entra a un campeonato de 4 u 8 jóvenes. Empieza cuando se llena el cupo."],
  ["Clasificatorios", "Grupos de 4: todos contra todos. Clasifican los dos primeros."],
  ["Semifinales y final", "Eliminación directa entre los clasificados hasta coronar al campeón."],
] as const;

const GoogleLogo = () => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>
);

export function ChessWelcome() {
  const [busy, setBusy] = useState(false);
  const signIn = async (provider: "google" | "lovable") => {
    setBusy(true);
    const result = await lovable.auth.signInWithOAuth(provider, { redirect_uri: window.location.origin });
    if (result.error) toast.error("No se pudo iniciar sesión. Intenta de nuevo.");
    setBusy(false);
  };
  const provider = "inline-flex min-h-11 w-full items-center justify-center gap-2.5 rounded-xl border border-[#747775] bg-white px-3 text-sm font-medium text-[#1F1F1F] transition hover:bg-[#f6f7f9] disabled:opacity-50 sm:w-64";
  return (
    <div>
      <div className="grid items-center gap-8 lg:grid-cols-[1.2fr_1fr]">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-widest text-primary">Juego en vivo</p>
          <h1 className="mt-2 text-3xl font-bold sm:text-4xl">Campeonato de Ajedrez</h1>
          <p className="mt-3 max-w-xl text-muted-foreground">Juega en línea contra otros jóvenes del Centro: clasificatorios por grupos, llaves de eliminación y una gran final. Cada partida se juega en vivo, con reloj de {CLOCK_MS / 60000} minutos por jugador.</p>
          <Panel className="mt-6">
            <h2 className="font-bold">Entra con tu cuenta para jugar</h2>
            <p className="mt-1 text-sm text-muted-foreground">Necesitamos saber quién eres para inscribirte y guardar tus partidas.</p>
            <div className="mt-4 grid gap-2 sm:flex sm:flex-wrap">
              <button type="button" disabled={busy} onClick={() => { void signIn("google"); }} className={provider}><GoogleLogo />Continuar con Google</button>
              <button type="button" disabled={busy} onClick={() => { void signIn("lovable"); }} className={provider}><LovableMark className="h-[18px] w-[18px]" />Continuar con Lovable</button>
            </div>
          </Panel>
        </div>
        <div className="grid justify-items-center"><HeroArt /></div>
      </div>
      <ol className="mt-8 grid gap-4 md:grid-cols-3">
        {FORMAT.map(([title, text], i) => (
          <li key={title}><Panel className="h-full"><span className="grid h-8 w-8 place-items-center rounded-full bg-primary text-sm font-bold text-primary-foreground">{i + 1}</span><h3 className="mt-3 font-bold">{title}</h3><p className="mt-1 text-sm text-muted-foreground">{text}</p></Panel></li>
        ))}
      </ol>
    </div>
  );
}

function TournamentCard({ t, me, champion, onOpen, onJoin, busy }: { t: LobbyItem; me: string; champion: string | undefined; onOpen: () => void; onJoin: () => void; busy: boolean }) {
  const chip = STATUS_CHIP[t.status] ?? { label: t.status, tone: "accent" as const };
  const mine = t.players.includes(me);
  const open = t.status === "inscripcion" && t.players.length < t.size;
  return (
    <Panel className="card-hover flex h-full flex-col">
      <div className="flex flex-wrap gap-2"><Chip tone={chip.tone}>{chip.label}</Chip>{mine && <Chip>Estás inscrito</Chip>}</div>
      <h3 className="mt-3 break-words text-lg font-bold">{t.name}</h3>
      <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground"><span className="flex items-center gap-1"><Users className="h-3.5 w-3.5" />{t.size} jugadores</span><span>{t.size === 8 ? "2 grupos · semifinales · final" : "1 grupo · final"}</span></p>
      {t.status === "inscripcion" && (<div className="mt-3"><div className="mb-1 flex justify-between text-xs"><span className="text-muted-foreground">Inscritos</span><span className="font-semibold">{t.players.length}/{t.size}</span></div><Bar value={(t.players.length / t.size) * 100} /></div>)}
      {t.status === "terminado" && champion && <p className="mt-3 flex items-center gap-2 rounded-xl bg-gold/20 p-2.5 text-sm font-semibold"><Trophy className="h-4 w-4 shrink-0" /><span className="min-w-0 truncate">Campeón: {champion}</span></p>}
      <div className="mt-auto grid gap-2 pt-4 sm:flex">
        {open && !mine && <PrimaryBtn disabled={busy} onClick={onJoin} aria-label={`Inscribirme en ${t.name}`}>Inscribirme</PrimaryBtn>}
        <GhostBtn onClick={onOpen} aria-label={`Abrir ${t.name}`}>{mine && t.status !== "inscripcion" && t.status !== "terminado" ? "Ir a mis partidas" : "Ver campeonato"}<ArrowRight className="h-4 w-4" /></GhostBtn>
      </div>
    </Panel>
  );
}

export function ChessLobby({ onOpen, onCreate }: { onOpen: (id: string) => void; onCreate: () => void }) {
  const { user, signOut } = useAuth();
  const lobby = useChessLobby(Boolean(user));
  const join = useServerFn(joinChessTournament);
  const [busy, setBusy] = useState(false);
  if (!user) return null;
  const items = lobby.data?.items ?? [];
  const names = lobby.data?.names ?? {};
  const groups: [string, LobbyItem[]][] = [
    ["Mis campeonatos", items.filter((t) => t.players.includes(user.id) && t.status !== "terminado")],
    ["Inscripciones abiertas", items.filter((t) => t.status === "inscripcion" && !t.players.includes(user.id))],
    ["En juego", items.filter((t) => !t.players.includes(user.id) && t.status !== "inscripcion" && t.status !== "terminado")],
    ["Finalizados", items.filter((t) => t.status === "terminado")],
  ];
  const doJoin = async (id: string) => {
    setBusy(true);
    try { const res = await join({ data: { tournamentId: id } }); if (res.ok) { toast.success("Quedaste inscrito"); onOpen(id); } else toast.error(res.error); }
    catch { toast.error("No se pudo completar la inscripción"); }
    setBusy(false);
  };
  return (
    <div>
      <PageHeader eyebrow="Juego en vivo" title="Campeonato de Ajedrez" desc="Inscríbete en un campeonato, juega los clasificatorios contra otros jóvenes y avanza por las llaves hasta la final."
        action={<PrimaryBtn className="w-full md:w-auto" onClick={onCreate}><Plus className="h-4 w-4" />Crear campeonato</PrimaryBtn>} />
      <p className="mb-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">Juegas como <b className="text-foreground">{user.name}</b><button type="button" onClick={() => { void signOut(); }} className="min-h-11 font-semibold text-primary hover:underline">Cerrar sesión</button></p>
      {lobby.isLoading && <Panel><p className="text-sm text-muted-foreground">Cargando campeonatos…</p></Panel>}
      {lobby.isError && <Panel><p role="alert" className="text-sm text-coral">No se pudieron cargar los campeonatos.</p><GhostBtn className="mt-3" onClick={() => { void lobby.refetch(); }}>Reintentar</GhostBtn></Panel>}
      {lobby.data && items.length === 0 && (
        <Panel className="text-center"><Swords className="mx-auto h-10 w-10 text-primary" /><h2 className="mt-3 text-lg font-bold">Aún no hay campeonatos</h2><p className="mt-1 text-sm text-muted-foreground">Crea el primero e invita a otros jóvenes a inscribirse.</p><PrimaryBtn className="mt-4" onClick={onCreate}><Plus className="h-4 w-4" />Crear campeonato</PrimaryBtn></Panel>
      )}
      {groups.filter(([, list]) => list.length > 0).map(([title, list]) => (
        <section key={title} className="mb-8" aria-label={title}>
          <h2 className="mb-3 text-lg font-bold">{title} <span className="text-sm font-normal text-muted-foreground">({list.length})</span></h2>
          <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {list.map((t) => <li key={t.id}><TournamentCard t={t} me={user.id} champion={t.champion_id ? names[t.champion_id] : undefined} busy={busy} onOpen={() => onOpen(t.id)} onJoin={() => { void doJoin(t.id); }} /></li>)}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** Pantalla completa para crear un campeonato. */
export function ChessCreate({ onClose, onCreated }: { onClose: () => void; onCreated: (id: string) => void }) {
  const create = useServerFn(createChessTournament);
  const [name, setName] = useState("");
  const [size, setSize] = useState<4 | 8>(4);
  const [busy, setBusy] = useState(false);
  const valid = name.trim().length >= 4;
  const submit = async () => {
    if (!valid) { toast.error("Escribe un nombre de al menos 4 letras"); return; }
    setBusy(true);
    try { const res = await create({ data: { name: name.trim(), size } }); if (res.ok && res.id) { toast.success("Campeonato creado: ya estás inscrito"); onCreated(res.id); } else if (!res.ok) toast.error(res.error); }
    catch { toast.error("No se pudo crear el campeonato"); }
    setBusy(false);
  };
  return (
    <form onSubmit={(e) => { e.preventDefault(); void submit(); }}>
      <GhostBtn type="button" onClick={onClose}><ArrowLeft className="h-4 w-4" />Volver a los campeonatos</GhostBtn>
      <h1 className="mt-4 text-2xl font-bold sm:text-3xl">Crear campeonato</h1>
      <p className="mt-1 max-w-2xl text-sm text-muted-foreground">Quedas inscrito de inmediato. El campeonato empieza solo cuando se completa el cupo: se sortean los grupos y se abren las partidas.</p>
      <div className="mt-5 grid gap-5 lg:grid-cols-3">
        <Panel className="lg:col-span-2">
          <label htmlFor="torneo-nombre" className="text-xs font-semibold text-muted-foreground">Nombre del campeonato</label>
          <input id="torneo-nombre" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} className="mt-1 min-h-11 w-full rounded-xl border bg-background px-3 text-sm" placeholder="Ej.: Copa Liderazgo Valiente" />
          <fieldset className="mt-5">
            <legend className="text-xs font-semibold text-muted-foreground">Formato</legend>
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              {SIZES.map((n) => (
                <button key={n} type="button" aria-pressed={size === n} onClick={() => setSize(n)} className={`rounded-2xl border p-4 text-left transition ${size === n ? "border-primary bg-accent ring-2 ring-primary/30" : "bg-background hover:bg-accent/50"}`}>
                  <span className="block text-lg font-bold">{n} jugadores</span>
                  <span className="mt-1 block text-sm text-muted-foreground">{n === 4 ? "Un grupo todos contra todos (3 fechas) y final entre los dos primeros." : "Dos grupos de 4 (3 fechas), semifinales cruzadas y final."}</span>
                </button>
              ))}
            </div>
          </fieldset>
        </Panel>
        <Panel className="lg:self-start">
          <h2 className="font-bold">Resumen</h2>
          <dl className="mt-3 space-y-2 text-sm">
            {[["Jugadores", String(size)], ["Clasificatorios", size === 8 ? "2 grupos de 4" : "1 grupo de 4"], ["Eliminación", size === 8 ? "Semifinales y final" : "Final"], ["Reloj", `${CLOCK_MS / 60000} min por jugador`]].map(([k, v]) => <div key={k} className="flex justify-between gap-3"><dt className="text-muted-foreground">{k}</dt><dd className="font-semibold">{v}</dd></div>)}
          </dl>
          <PrimaryBtn type="submit" disabled={busy} className="mt-4 w-full">{busy ? "Creando…" : "Crear e inscribirme"}</PrimaryBtn>
        </Panel>
      </div>
    </form>
  );
}
