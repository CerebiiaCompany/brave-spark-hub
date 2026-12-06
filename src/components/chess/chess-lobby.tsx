// Campeonato de ajedrez: portada, lista de campeonatos y pantalla para crear uno (modo demostración, sin cuentas).
import { useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, ArrowRight, ChessKing, ChessKnight, ChessQueen, ChessRook, Plus, Swords, Trophy, Users } from "lucide-react";
import { Bar, Chip, GhostBtn, Panel, PrimaryBtn } from "@/components/ui-kit";
import type { TournamentRow } from "@/lib/chess-data";
import { ME, createTournament, joinTournament } from "@/lib/chess-demo";
import { useChessDemo } from "@/lib/chess-demo-hooks";
import { CLOCK_MS, SIZES } from "@/lib/chess-tournament";

type LobbyItem = TournamentRow & { players: string[] };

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
  ["Inscripción", "Entra a un campeonato de 4 u 8 jugadores. Empieza cuando se llena el cupo."],
  ["Clasificatorios", "Grupos de 4: todos contra todos. Clasifican los dos primeros."],
  ["Semifinales y final", "Eliminación directa entre los clasificados hasta coronar al campeón."],
] as const;

function ChessHero({ onCreate }: { onCreate: () => void }) {
  return (
    <div className="mb-8">
      <div className="grid items-center gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-widest text-primary">Demostración · rivales simulados</p>
          <h1 className="mt-2 text-3xl font-bold sm:text-4xl">Campeonato de Ajedrez</h1>
          <p className="mt-3 max-w-xl text-muted-foreground">Inscríbete en un campeonato, juega los clasificatorios por grupos y avanza por las llaves hasta la final. Cada partida tiene reloj de {CLOCK_MS / 60000} minutos por jugador.</p>
          <PrimaryBtn className="mt-5 w-full sm:w-auto" onClick={onCreate}><Plus className="h-4 w-4" />Crear campeonato</PrimaryBtn>
        </div>
        <div className="grid justify-items-center"><div className="w-full max-w-[16rem] lg:max-w-xs"><HeroArt /></div></div>
      </div>
      <ol className="mt-6 grid gap-3 md:grid-cols-3">
        {FORMAT.map(([title, text], i) => (
          <li key={title}><Panel className="h-full"><span className="grid h-8 w-8 place-items-center rounded-full bg-primary text-sm font-bold text-primary-foreground">{i + 1}</span><h2 className="mt-3 font-bold">{title}</h2><p className="mt-1 text-sm text-muted-foreground">{text}</p></Panel></li>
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
  const demo = useChessDemo();
  const items: LobbyItem[] = demo.state.tournaments.map((t) => ({ ...t, players: demo.state.entries.filter((e) => e.tournament_id === t.id).map((e) => e.user_id) }));
  const groups: [string, LobbyItem[]][] = [
    ["Mis campeonatos", items.filter((t) => t.players.includes(ME) && t.status !== "terminado")],
    ["Inscripciones abiertas", items.filter((t) => t.status === "inscripcion" && !t.players.includes(ME))],
    ["En juego", items.filter((t) => !t.players.includes(ME) && t.status !== "inscripcion" && t.status !== "terminado")],
    ["Finalizados", items.filter((t) => t.status === "terminado")],
  ];
  const doJoin = (id: string) => {
    const res = demo.run((s, now) => joinTournament(s, id, ME, now, Math.random));
    if (res.error) toast.error(res.error); else { toast.success("Quedaste inscrito"); onOpen(id); }
  };
  return (
    <div>
      <ChessHero onCreate={onCreate} />
      {items.length === 0 && (
        <Panel className="text-center"><Swords className="mx-auto h-10 w-10 text-primary" /><h2 className="mt-3 text-lg font-bold">Aún no hay campeonatos</h2><p className="mt-1 text-sm text-muted-foreground">Crea el primero para empezar a jugar.</p></Panel>
      )}
      {groups.filter(([, list]) => list.length > 0).map(([title, list]) => (
        <section key={title} className="mb-8" aria-label={title}>
          <h2 className="mb-3 text-lg font-bold">{title} <span className="text-sm font-normal text-muted-foreground">({list.length})</span></h2>
          <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {list.map((t) => <li key={t.id}><TournamentCard t={t} me={ME} champion={t.champion_id ? demo.names[t.champion_id] : undefined} busy={false} onOpen={() => onOpen(t.id)} onJoin={() => doJoin(t.id)} /></li>)}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** Pantalla completa para crear un campeonato. */
export function ChessCreate({ onClose, onCreated }: { onClose: () => void; onCreated: (id: string) => void }) {
  const demo = useChessDemo();
  const [name, setName] = useState("");
  const [size, setSize] = useState<4 | 8>(4);
  const submit = () => {
    const res = demo.run((s, now) => createTournament(s, name, size, now));
    if (res.error || !res.id) { toast.error(res.error ?? "No se pudo crear el campeonato"); return; }
    toast.success("Campeonato creado: ya estás inscrito");
    onCreated(res.id);
  };
  return (
    <form onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <GhostBtn type="button" onClick={onClose}><ArrowLeft className="h-4 w-4" />Volver a los campeonatos</GhostBtn>
      <h1 className="mt-4 text-2xl font-bold sm:text-3xl">Crear campeonato</h1>
      <p className="mt-1 max-w-2xl text-sm text-muted-foreground">Quedas inscrito de inmediato. Los demás cupos se llenan con rivales simulados; al completarse, se sortean los grupos y se abren las partidas.</p>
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
          <PrimaryBtn type="submit" className="mt-4 w-full">Crear e inscribirme</PrimaryBtn>
        </Panel>
      </div>
    </form>
  );
}
