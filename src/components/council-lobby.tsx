import { useState, type ReactNode } from "react";
import {
  ArrowLeft, ArrowRight, CalendarDays, Check, CheckCircle2, Clock3, DoorOpen, FileText, Gavel,
  Hourglass, Landmark, ListChecks, Lock, Search, Target, Trophy, UserCog, Users, Video,
} from "lucide-react";
import { Chip, GhostBtn, PageHeader, Panel, PrimaryBtn } from "@/components/ui-kit";
import {
  COUNCIL_ROLE_INFO, MIN_MOTIVATION, canEnterRoom, freeSeats, nextSession, requestJoin, roleSeats,
  type CouncilRoom, type Membership,
} from "@/lib/council";
import { councilCan, type CouncilRole } from "@/lib/progress";

export type LobbySearch = { vista?: string; q?: string; tipo?: string; estado?: string; ingreso?: string; sala?: string; gestion?: string };

const STEPS = [
  { icon: Search, title: "Explora", text: "Busca por nombre, ID o administrador." },
  { icon: FileText, title: "Revisa", text: "Lee la ficha, la programación y los roles libres." },
  { icon: Hourglass, title: "Solicita", text: "Elige tu rol y envía la solicitud." },
  { icon: DoorOpen, title: "Entra", text: "Con el ingreso aprobado, abre la sala." },
];
const field = "min-h-11 w-full rounded-xl border bg-background px-3 text-sm";
const roleIcon = (role: CouncilRole) => COUNCIL_ROLE_INFO.find((item) => item.k === role)?.icon;

function StatusChip({ room }: { room: CouncilRoom }) {
  return <Chip tone={room.live ? "coral" : "warning"}>{room.live ? "● En sesión" : "Programada"}</Chip>;
}

function MemberChip({ membership }: { membership: Membership | undefined }) {
  if (!membership) return null;
  return membership.status === "miembro"
    ? <Chip tone="success"><Check className="mr-1 h-3.5 w-3.5" />{membership.by === "admin" ? "Asignada" : "Ingreso aprobado"}</Chip>
    : <Chip tone="violet"><Hourglass className="mr-1 h-3.5 w-3.5" />En revisión</Chip>;
}

function Facts({ room }: { room: CouncilRoom }) {
  const next = nextSession(room);
  return (
    <dl className="mt-4 space-y-2 text-xs">
      <div className="flex items-start gap-2"><UserCog className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" /><dt className="sr-only">Administra</dt><dd className="min-w-0">Administra: <span className="font-semibold">{room.admins.map((a) => a.n).join(", ")}</span></dd></div>
      <div className="flex items-start gap-2"><CalendarDays className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" /><dt className="sr-only">Próxima sesión</dt><dd className="min-w-0">{next ? `${next.label} · ${next.when}` : room.when}</dd></div>
      <div className="flex items-start gap-2"><Users className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" /><dt className="sr-only">Cupos</dt><dd className="min-w-0">{room.members}/{room.capacity} curules · {freeSeats(room) === 0 ? "sin cupo" : `${roleSeats(room).filter((seat) => seat.free > 0).length} roles disponibles`}</dd></div>
    </dl>
  );
}

function RoomCard({ room, membership, onOpen, onEnter }: { room: CouncilRoom; membership: Membership | undefined; onOpen: () => void; onEnter?: () => void }) {
  return (
    <li className="flex min-w-0 flex-col rounded-2xl border bg-card p-4 shadow-soft">
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-md bg-secondary px-2 py-1 font-mono text-[11px] font-bold tracking-wide">{room.code}</span>
        <StatusChip room={room} />
        <MemberChip membership={membership} />
        {room.video && <Chip tone="violet"><Video className="mr-1 h-3.5 w-3.5" />Videollamada</Chip>}
      </div>
      <h3 className="mt-3 text-base font-bold">{room.name}</h3>
      <p className="mt-0.5 text-xs text-muted-foreground">{room.type} · {room.territory}</p>
      <p className="mt-3 line-clamp-2 text-sm text-muted-foreground">{room.bill.title}</p>
      {membership && <p className="mt-3 rounded-xl bg-accent/60 px-3 py-2 text-sm font-semibold">{roleIcon(membership.role)} {membership.status === "miembro" ? "Tu rol" : "Rol solicitado"}: {membership.role}</p>}
      <Facts room={room} />
      <div className="mt-auto flex flex-wrap items-center gap-2 pt-4">
        {!membership && <Chip tone={room.access === "libre" ? "success" : "accent"}>{room.access === "libre" ? "Ingreso libre" : <><Lock className="mr-1 h-3 w-3" />Requiere aprobación</>}</Chip>}
        {onEnter && canEnterRoom(membership) && <PrimaryBtn className="flex-1" onClick={onEnter} aria-label={`${room.live ? "Entrar a la sala" : "Recorrer la sala"} ${room.name}`}><DoorOpen className="h-4 w-4" />{room.live ? "Entrar a la sala" : "Recorrer la sala"}</PrimaryBtn>}
        <GhostBtn className={membership ? "flex-1" : "ml-auto"} onClick={onOpen} aria-label={`Ver ficha de ${room.name}`}>Ver ficha<ArrowRight className="h-4 w-4" /></GhostBtn>
      </div>
    </li>
  );
}

function RoomDetail({ room, membership, onBack, onRequest, onCancel, onEnter }: {
  room: CouncilRoom; membership: Membership | undefined; onBack: () => void;
  onRequest: (role: CouncilRole, note: string) => void; onCancel: () => void; onEnter: () => void;
}) {
  const [role, setRole] = useState<CouncilRole | null>(null);
  const [read, setRead] = useState(false);
  const [note, setNote] = useState("");
  const [confirmLeave, setConfirmLeave] = useState(false);
  const seats = roleSeats(room);
  const full = freeSeats(room) === 0;
  const result = requestJoin(room, membership, { role, read, note });
  const admin = room.admins[0]?.n ?? "el administrador";

  return (
    <div>
      <GhostBtn onClick={onBack}><ArrowLeft className="h-4 w-4" />Volver a las salas</GhostBtn>
      <div className="mt-4 rounded-2xl border bg-card p-4 shadow-soft sm:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-md bg-secondary px-2 py-1 font-mono text-xs font-bold tracking-wide">ID {room.code}</span>
          <StatusChip room={room} />
          <Chip tone={room.access === "libre" ? "success" : "accent"}>{room.access === "libre" ? "Ingreso libre" : "Requiere aprobación"}</Chip>
          <Chip tone="gold"><Trophy className="mr-1 h-3.5 w-3.5" />+{room.xp} XP</Chip>
          {room.video && <Chip tone="violet"><Video className="mr-1 h-3.5 w-3.5" />Con videollamada</Chip>}
        </div>
        <h2 className="mt-3 text-2xl font-bold sm:text-3xl">{room.name}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{room.type} · {room.territory}</p>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-3">
        <div className="min-w-0 space-y-5 lg:col-span-2">
          <Panel>
            <h3 className="flex items-center gap-2 font-bold"><FileText className="h-4 w-4 text-primary" />Ficha de la actividad</h3>
            <div className="mt-4 rounded-2xl border border-primary/20 bg-accent/50 p-4">
              <p className="text-xs font-bold uppercase tracking-wide text-primary">Proyecto que se debate</p>
              <p className="mt-2 text-lg font-bold">{room.bill.title}</p>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{room.bill.summary}</p>
              <p className="mt-3 text-xs text-muted-foreground">Propone: {room.bill.author}</p>
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl bg-secondary p-4">
                <p className="flex items-center gap-2 text-sm font-bold"><Target className="h-4 w-4 text-primary" />Objetivo</p>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{room.bill.objective}</p>
                <p className="mt-3 flex items-center gap-2 text-xs text-muted-foreground"><Clock3 className="h-3.5 w-3.5" />{room.bill.duration} · {Math.round(room.speakSecs / 60 * 10) / 10} min por turno</p>
              </div>
              <div className="rounded-2xl bg-secondary p-4">
                <p className="flex items-center gap-2 text-sm font-bold"><Gavel className="h-4 w-4 text-primary" />Reglas</p>
                <ul className="mt-2 space-y-1.5 text-sm text-muted-foreground">{room.bill.rules.map((rule) => <li key={rule} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-success" />{rule}</li>)}</ul>
              </div>
            </div>
            <p className="mt-5 flex items-center gap-2 text-sm font-bold"><ListChecks className="h-4 w-4 text-primary" />Orden del día</p>
            <ol className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
              {room.agenda.map((item, index) => <li key={item} className="rounded-xl bg-secondary p-3 text-xs"><span className="font-bold text-primary">{index + 1}.</span><span className="mt-1 block font-semibold">{item}</span></li>)}
            </ol>
          </Panel>

          <Panel>
            <h3 className="flex items-center gap-2 font-bold"><CalendarDays className="h-4 w-4 text-primary" />Programación</h3>
            <ol className="mt-4 space-y-2">
              {room.schedule.map((item) => (
                <li key={item.label} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border p-3">
                  <div className="min-w-0"><p className="text-sm font-semibold">{item.label}</p><p className="mt-0.5 text-xs text-muted-foreground">{item.when}</p></div>
                  <Chip tone={item.state === "En curso" ? "coral" : item.state === "Realizada" ? "success" : "warning"}>{item.state}</Chip>
                </li>
              ))}
            </ol>
          </Panel>
        </div>

        <div className="min-w-0 space-y-5">
          <Panel className="border-primary/30">
            <h3 className="font-bold">Tu participación</h3>
            {membership?.status === "miembro" && (
              <div className="mt-3">
                <p className="flex items-center gap-2 text-sm font-semibold text-success"><CheckCircle2 className="h-4 w-4 shrink-0" />{membership.by === "admin" ? `Sala asignada por ${admin}` : "Ingreso aprobado"}</p>
                <p className="mt-3 rounded-xl bg-accent/60 px-3 py-2 text-sm font-semibold">{roleIcon(membership.role)} Tu rol: {membership.role}</p>
                <p className="mt-3 text-sm text-muted-foreground">{room.live ? "La sesión está en curso. Al entrar verás el punto actual del orden del día." : `La sesión inicia el ${room.when.toLowerCase()}. Mientras tanto puedes recorrer la sala y preparar tus argumentos.`}</p>
                <PrimaryBtn className="mt-4 w-full" onClick={onEnter}><DoorOpen className="h-4 w-4" />{room.live ? "Entrar a la sala" : "Recorrer la sala"}</PrimaryBtn>
                <GhostBtn className="mt-2 w-full" onClick={() => (confirmLeave ? onCancel() : setConfirmLeave(true))}>{confirmLeave ? "Confirmar: retirarme de la sala" : "Retirarme de la sala"}</GhostBtn>
              </div>
            )}
            {membership?.status === "pendiente" && (
              <div className="mt-3">
                <p className="flex items-center gap-2 text-sm font-semibold text-violet"><Hourglass className="h-4 w-4 shrink-0" />Solicitud en revisión</p>
                <p className="mt-3 rounded-xl bg-accent/60 px-3 py-2 text-sm font-semibold">{roleIcon(membership.role)} Rol solicitado: {membership.role}</p>
                <p className="mt-3 text-sm text-muted-foreground">{admin} revisará tu solicitud. Cuando la apruebe, la sala aparecerá en «Mis salas». En esta demostración puedes decidirla tú en la pestaña «Administrar».</p>
                <GhostBtn className="mt-4 w-full" onClick={onCancel}>Cancelar solicitud</GhostBtn>
              </div>
            )}
            {!membership && full && <p className="mt-3 flex items-start gap-2 rounded-xl bg-warning/10 p-3 text-sm"><Lock className="mt-0.5 h-4 w-4 shrink-0 text-warning" />Esta sala no tiene cupos disponibles. Puedes revisar su ficha o buscar otra sala.</p>}
            {!membership && !full && (
              <form className="mt-3" onSubmit={(event) => { event.preventDefault(); if (result.ok && role) onRequest(role, note.trim()); }}>
                <p className="text-sm text-muted-foreground">{room.access === "libre" ? "Esta sala es de ingreso libre: elige un rol y quedas dentro." : `Elige un rol y envía tu solicitud. ${admin} la revisa antes de darte ingreso.`}</p>
                <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-sm font-medium">
                  <input type="checkbox" checked={read} onChange={(event) => setRead(event.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--primary)]" />
                  <span>Leí la ficha, las reglas y la programación.</span>
                </label>
                {room.access === "aprobacion" && (
                  <div className="mt-3">
                    <label htmlFor="motivo" className="text-sm font-semibold">¿Por qué quieres participar?</label>
                    <textarea id="motivo" value={note} onChange={(event) => setNote(event.target.value)} maxLength={300} className="mt-1.5 h-24 w-full rounded-xl border bg-background p-3 text-sm" placeholder={`Mínimo ${MIN_MOTIVATION} caracteres`} />
                  </div>
                )}
                {!result.ok && <p className="mt-3 text-sm font-medium text-primary">{result.error}</p>}
                <PrimaryBtn type="submit" className="mt-3 w-full" disabled={!result.ok}>{room.access === "libre" ? "Unirme a la sala" : "Solicitar ingreso"}</PrimaryBtn>
              </form>
            )}
          </Panel>

          <Panel>
            <h3 className="font-bold">Roles y cupos</h3>
            <p className="mt-1 text-xs text-muted-foreground">{room.members}/{room.capacity} curules ocupadas</p>
            <div className="mt-3 space-y-2" role="radiogroup" aria-label="Roles de la sala">
              {seats.map((seat) => {
                const mine = membership?.role === seat.k;
                const selectable = !membership && seat.free > 0;
                const selected = !membership && role === seat.k;
                const p = councilCan(seat.k);
                const abilities = [p.speak && "Interviene", p.vote && "Vota", p.moderate && "Modera", p.agenda && "Lleva la agenda", p.report && "Entrega documento"].filter((x): x is string => Boolean(x));
                return (
                  <button key={seat.k} type="button" role="radio" aria-checked={selected || mine} disabled={!selectable} onClick={() => setRole(seat.k)}
                    className={`w-full rounded-xl border p-3 text-left transition disabled:cursor-default ${selected || mine ? "border-primary bg-accent ring-2 ring-primary/20" : selectable ? "hover:border-primary/40 hover:bg-accent/40" : seat.free === 0 ? "opacity-60" : ""}`}>
                    <span className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
                      <span className="text-xl">{seat.icon}</span>
                      <span className="min-w-0 text-sm font-bold">{seat.k}</span>
                      <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${mine ? "bg-primary text-primary-foreground" : seat.free > 0 ? "bg-success/15 text-success" : "bg-secondary text-muted-foreground"}`}>{mine ? "Tu rol" : seat.free === 0 ? "Ocupado" : seat.free === 1 ? "1 cupo" : `${seat.free} cupos`}</span>
                    </span>
                    <span className="mt-1.5 block text-xs text-muted-foreground">{seat.d}</span>
                    <span className="mt-2 flex flex-wrap gap-1">{abilities.map((a) => <span key={a} className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-semibold">{a}</span>)}</span>
                  </button>
                );
              })}
            </div>
          </Panel>

          <Panel>
            <h3 className="flex items-center gap-2 font-bold"><UserCog className="h-4 w-4 text-primary" />Administración</h3>
            <ul className="mt-3 space-y-3">
              {room.admins.map((a) => (
                <li key={a.n} className="flex items-center gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-accent text-sm font-bold text-accent-foreground">{a.n.split(" ").map((w) => w[0]).join("").slice(0, 2)}</span>
                  <span className="min-w-0"><span className="block text-sm font-semibold">{a.n}</span><span className="block text-xs text-muted-foreground">{a.cargo}</span></span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-muted-foreground">Los administradores aprueban solicitudes, asignan roles y programan las sesiones.</p>
          </Panel>
        </div>
      </div>
    </div>
  );
}

export function CouncilLobby({ rooms, memberships, search, onSearch, onRequest, onCancel, onEnter, admin }: {
  rooms: CouncilRoom[];
  memberships: Record<string, Membership>;
  search: LobbySearch;
  onSearch: (patch: LobbySearch, replace?: boolean) => void;
  onRequest: (roomId: string, role: CouncilRole, note: string) => void;
  onCancel: (roomId: string) => void;
  onEnter: (roomId: string) => void;
  /** Panel de administración de salas (pestaña «Administrar»). */
  admin: ReactNode;
}) {
  const detail = rooms.find((room) => room.id === search.sala);
  const tab = search.vista === "explorar" ? "explorar" : search.vista === "administrar" ? "administrar" : "mis";
  const mine = rooms.filter((room) => memberships[room.id]);
  const assigned = mine.filter((room) => memberships[room.id]?.status === "miembro");
  const pending = mine.filter((room) => memberships[room.id]?.status === "pendiente");
  const types = [...new Set(rooms.map((room) => room.type))];
  const q = (search.q ?? "").trim().toLowerCase();
  const list = rooms.filter((room) =>
    (!q || [room.name, room.code, room.territory, room.bill.title, ...room.admins.map((a) => a.n)].some((value) => value.toLowerCase().includes(q)))
    && (!search.tipo || room.type === search.tipo)
    && (!search.estado || (search.estado === "en-sesion" ? room.live : !room.live))
    && (!search.ingreso || (search.ingreso === "con-cupo" ? freeSeats(room) > 0 : room.access === search.ingreso)));
  const filtered = Boolean(q || search.tipo || search.estado || search.ingreso);

  if (tab === "administrar" && search.gestion) return <>{admin}</>;

  if (detail) {
    return (
      <RoomDetail key={detail.id} room={detail} membership={memberships[detail.id]}
        onBack={() => onSearch({ sala: "" })} onRequest={(role, note) => onRequest(detail.id, role, note)}
        onCancel={() => onCancel(detail.id)} onEnter={() => onEnter(detail.id)} />
    );
  }

  return (
    <div>
      <PageHeader
        eyebrow="Democracia en acción"
        title="Concejo Simulado"
        desc="Revisa las salas que tienes asignadas o busca una nueva, solicita tu ingreso con el rol que prefieras y entra a debatir. Si administras salas, créalas y gestiónalas en «Administrar»."
      />

      <ol aria-label="Cómo participar" className="mb-6 grid grid-cols-2 gap-2 lg:grid-cols-4">
        {STEPS.map((step, index) => (
          <li key={step.title} className="flex min-w-0 gap-3 rounded-2xl bg-secondary p-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-card text-primary"><step.icon className="h-4 w-4" /></span>
            <span className="min-w-0"><span className="block text-sm font-bold">{index + 1}. {step.title}</span><span className="block text-xs text-muted-foreground">{step.text}</span></span>
          </li>
        ))}
      </ol>

      <div role="tablist" aria-label="Salas" className="mb-5 grid grid-cols-3 gap-1 rounded-2xl bg-secondary p-1 sm:inline-grid">
        {([["mis", `Mis salas (${mine.length})`], ["explorar", `Explorar salas (${rooms.length})`], ["administrar", "Administrar"]] as const).map(([key, label]) => (
          <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => onSearch({ vista: key === "mis" ? "" : key, gestion: "" })}
            className={`min-h-11 rounded-xl px-2 text-xs font-semibold transition sm:px-4 sm:text-sm ${tab === key ? "bg-card text-primary shadow-soft" : "text-muted-foreground hover:text-foreground"}`}>{label}</button>
        ))}
      </div>

      {tab === "mis" && (
        mine.length === 0 ? (
          <Panel className="text-center">
            <Landmark className="mx-auto h-10 w-10 text-primary" />
            <p className="mt-3 font-bold">Aún no haces parte de ninguna sala</p>
            <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">Explora el directorio, revisa la ficha y solicita tu ingreso con el rol que quieras practicar.</p>
            <PrimaryBtn className="mt-4" onClick={() => onSearch({ vista: "explorar" })}>Explorar salas</PrimaryBtn>
          </Panel>
        ) : (
          <div className="space-y-6">
            {assigned.length > 0 && (
              <section aria-labelledby="mis-asignadas">
                <h2 id="mis-asignadas" className="mb-3 text-sm font-bold uppercase tracking-wide text-muted-foreground">Asignadas y aprobadas · {assigned.length}</h2>
                <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {assigned.map((room) => <RoomCard key={room.id} room={room} membership={memberships[room.id]} onOpen={() => onSearch({ sala: room.id })} onEnter={() => onEnter(room.id)} />)}
                </ul>
              </section>
            )}
            {pending.length > 0 && (
              <section aria-labelledby="mis-pendientes">
                <h2 id="mis-pendientes" className="mb-3 text-sm font-bold uppercase tracking-wide text-muted-foreground">Solicitudes en revisión · {pending.length}</h2>
                <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {pending.map((room) => <RoomCard key={room.id} room={room} membership={memberships[room.id]} onOpen={() => onSearch({ sala: room.id })} />)}
                </ul>
              </section>
            )}
          </div>
        )
      )}

      {tab === "administrar" && admin}

      {tab === "explorar" && (
        <div>
          <div className="grid gap-3 rounded-2xl border bg-card p-4 shadow-soft sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))]">
            <div className="min-w-0 sm:col-span-2 lg:col-span-1">
              <label htmlFor="buscar-sala" className="text-xs font-semibold text-muted-foreground">Buscar por nombre, ID o administrador</label>
              <div className="relative mt-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <input id="buscar-sala" type="text" inputMode="search" value={search.q ?? ""} onChange={(event) => onSearch({ q: event.target.value }, true)} placeholder="Ej.: CS-CUC-014" className={`${field} pl-9`} />
              </div>
            </div>
            <div className="min-w-0">
              <label htmlFor="filtro-tipo" className="text-xs font-semibold text-muted-foreground">Tipo de sala</label>
              <select id="filtro-tipo" value={search.tipo ?? ""} onChange={(event) => onSearch({ tipo: event.target.value }, true)} className={`${field} mt-1`}>
                <option value="">Todos</option>{types.map((type) => <option key={type} value={type}>{type}</option>)}
              </select>
            </div>
            <div className="min-w-0">
              <label htmlFor="filtro-estado" className="text-xs font-semibold text-muted-foreground">Estado</label>
              <select id="filtro-estado" value={search.estado ?? ""} onChange={(event) => onSearch({ estado: event.target.value }, true)} className={`${field} mt-1`}>
                <option value="">Todos</option><option value="en-sesion">En sesión</option><option value="programada">Programada</option>
              </select>
            </div>
            <div className="min-w-0">
              <label htmlFor="filtro-ingreso" className="text-xs font-semibold text-muted-foreground">Ingreso</label>
              <select id="filtro-ingreso" value={search.ingreso ?? ""} onChange={(event) => onSearch({ ingreso: event.target.value }, true)} className={`${field} mt-1`}>
                <option value="">Todos</option><option value="libre">Ingreso libre</option><option value="aprobacion">Requiere aprobación</option><option value="con-cupo">Con cupo disponible</option>
              </select>
            </div>
          </div>
          <div className="my-4 flex flex-wrap items-center justify-between gap-2 text-sm">
            <p className="text-muted-foreground" aria-live="polite">{list.length} {list.length === 1 ? "sala encontrada" : "salas encontradas"}</p>
            {filtered && <button type="button" className="font-semibold text-primary hover:underline" onClick={() => onSearch({ q: "", tipo: "", estado: "", ingreso: "" }, true)}>Limpiar filtros</button>}
          </div>
          {list.length === 0 ? (
            <Panel className="text-center"><p className="font-bold">Ninguna sala coincide con tu búsqueda</p><p className="mt-1 text-sm text-muted-foreground">Prueba con otro ID, nombre o quita algún filtro.</p></Panel>
          ) : (
            <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {list.map((room) => <RoomCard key={room.id} room={room} membership={memberships[room.id]} onOpen={() => onSearch({ sala: room.id })} onEnter={() => onEnter(room.id)} />)}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
