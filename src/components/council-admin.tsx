// Administración de salas del Concejo: crear, editar, programar, decidir solicitudes y activar la videollamada.
import { useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, CalendarDays, Check, DoorOpen, Pencil, Play, Plus, Square, Trash2, UserCog, Users, Video, X } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Chip, GhostBtn, Panel, PrimaryBtn } from "@/components/ui-kit";
import { useApp, type CouncilState } from "@/lib/app-store";
import {
  COUNCIL_ROLE_INFO, MAX_CAPACITY, MIN_CAPACITY, ROOM_TYPES, approveRequest, buildRoom, canEnterRoom, draftFields, roleSeats,
  roomCode, roomDraftIssues, setRoomLive, type CouncilRoom, type JoinRequest, type RoomDraft,
} from "@/lib/council";

/** Valor de `?gestion=` que abre la pantalla de crear sala. */
const NEW_ROOM = "nueva";
const field = "mt-1 min-h-11 w-full rounded-xl border bg-background px-3 text-sm";
const label = "text-xs font-semibold text-muted-foreground";
const emptyDraft: RoomDraft = {
  name: "", type: ROOM_TYPES[0] ?? "", territory: "", access: "aprobacion", capacity: 20, title: "", summary: "", objective: "",
  sessionLabel: "Primera sesión", when: "", speakMin: 3, xp: 120, video: false,
};
const draftOf = (room: CouncilRoom): RoomDraft => ({
  name: room.name, type: room.type, territory: room.territory, access: room.access, capacity: room.capacity, title: room.bill.title,
  summary: room.bill.summary, objective: room.bill.objective, sessionLabel: room.schedule[0]?.label ?? "", when: room.when,
  speakMin: Math.round((room.speakSecs / 60) * 10) / 10, xp: room.xp, video: Boolean(room.video),
});

const sectionTitle = "flex items-center gap-2 font-bold";

/** Pantalla completa para crear o editar una sala. */
function RoomScreen({ room, codes, onSave, onClose }: { room: CouncilRoom | undefined; codes: string[]; onSave: (draft: RoomDraft) => void; onClose: () => void }) {
  const [d, setD] = useState<RoomDraft>(room ? draftOf(room) : emptyDraft);
  const [tried, setTried] = useState(false);
  const issues = roomDraftIssues(d, room?.members ?? 0);
  const up = (patch: Partial<RoomDraft>) => setD((cur) => ({ ...cur, ...patch }));
  const code = room?.code ?? (d.territory.trim().length >= 3 ? roomCode(d.territory, codes) : "automático");
  return (
    <form onSubmit={(event) => { event.preventDefault(); setTried(true); if (issues.length === 0) onSave(d); }}>
      <GhostBtn type="button" onClick={onClose}><ArrowLeft className="h-4 w-4" />{room ? "Volver a la sala" : "Volver a la administración"}</GhostBtn>
      <h2 className="mt-4 text-2xl font-bold sm:text-3xl">{room ? `Editar sala ${room.code}` : "Crear sala"}</h2>
      <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{room ? "Los cambios se ven de inmediato en el directorio y en la ficha." : "La sala recibe un ID automático, queda programada y aparece en el directorio para recibir solicitudes."}</p>

      <div className="mt-5 grid gap-5 lg:grid-cols-3">
        <div className="min-w-0 space-y-5 lg:col-span-2">
          <Panel>
            <h3 className={sectionTitle}><span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-primary text-xs text-primary-foreground">1</span>Datos de la sala</h3>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2"><label htmlFor="sala-nombre" className={label}>Nombre de la sala</label><input id="sala-nombre" value={d.name} onChange={(e) => up({ name: e.target.value })} maxLength={60} className={field} placeholder="Ej.: Concejo Juvenil Pamplona" /></div>
              <div><label htmlFor="sala-tipo" className={label}>Tipo de sala</label><select id="sala-tipo" value={d.type} onChange={(e) => up({ type: e.target.value })} className={field}>{ROOM_TYPES.map((t) => <option key={t}>{t}</option>)}</select></div>
              <div><label htmlFor="sala-territorio" className={label}>Territorio</label><input id="sala-territorio" value={d.territory} onChange={(e) => up({ territory: e.target.value })} maxLength={60} className={field} placeholder="Ciudad, departamento" /></div>
              <div><label htmlFor="sala-ingreso" className={label}>Forma de ingreso</label><select id="sala-ingreso" value={d.access} onChange={(e) => up({ access: e.target.value === "libre" ? "libre" : "aprobacion" })} className={field}><option value="aprobacion">Requiere aprobación</option><option value="libre">Ingreso libre</option></select></div>
              <div><label htmlFor="sala-cupo" className={label}>Cupo de curules ({MIN_CAPACITY}–{MAX_CAPACITY})</label><input id="sala-cupo" type="number" inputMode="numeric" min={MIN_CAPACITY} max={MAX_CAPACITY} value={Number.isNaN(d.capacity) ? "" : d.capacity} onChange={(e) => up({ capacity: e.target.valueAsNumber })} className={field} /></div>
            </div>
          </Panel>

          <Panel>
            <h3 className={sectionTitle}><span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-primary text-xs text-primary-foreground">2</span>Actividad que se debate</h3>
            <div className="mt-3 grid gap-3">
              <div><label htmlFor="sala-proyecto" className={label}>Proyecto que se debate</label><input id="sala-proyecto" value={d.title} onChange={(e) => up({ title: e.target.value })} maxLength={120} className={field} placeholder="Ej.: Proyecto de Acuerdo 040 — Bibliotecas abiertas" /></div>
              <div><label htmlFor="sala-resumen" className={label}>Resumen del proyecto (opcional)</label><textarea id="sala-resumen" value={d.summary} onChange={(e) => up({ summary: e.target.value })} maxLength={300} className="mt-1 h-20 w-full rounded-xl border bg-background p-3 text-sm" /></div>
              <div><label htmlFor="sala-objetivo" className={label}>Objetivo de la actividad</label><input id="sala-objetivo" value={d.objective} onChange={(e) => up({ objective: e.target.value })} maxLength={160} className={field} placeholder="Qué deben lograr los participantes" /></div>
            </div>
          </Panel>

          <Panel>
            <h3 className={sectionTitle}><span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-primary text-xs text-primary-foreground">3</span>Sesión y reglas</h3>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {!room && <div><label htmlFor="sala-sesion" className={label}>Nombre de la primera sesión</label><input id="sala-sesion" value={d.sessionLabel} onChange={(e) => up({ sessionLabel: e.target.value })} maxLength={60} className={field} /></div>}
              <div><label htmlFor="sala-fecha" className={label}>{room ? "Próxima sesión (fecha y hora)" : "Fecha y hora"}</label><input id="sala-fecha" value={d.when} onChange={(e) => up({ when: e.target.value })} maxLength={40} disabled={room?.live} className={field} placeholder="Ej.: Vie 18 dic · 4:00 PM" /></div>
              <div><label htmlFor="sala-turno" className={label}>Minutos por turno de palabra</label><input id="sala-turno" type="number" inputMode="decimal" min={1} max={10} step={0.5} value={Number.isNaN(d.speakMin) ? "" : d.speakMin} onChange={(e) => up({ speakMin: e.target.valueAsNumber })} className={field} /></div>
              <div><label htmlFor="sala-xp" className={label}>XP por completar la sesión</label><select id="sala-xp" value={d.xp} onChange={(e) => up({ xp: Number(e.target.value) })} className={field}>{[80, 100, 120, 150, 180, 200].map((n) => <option key={n} value={n}>{n} XP</option>)}</select></div>
            </div>
            <label className="mt-4 grid cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border p-3">
              <span className="min-w-0"><span className="flex items-center gap-2 text-sm font-semibold"><Video className="h-4 w-4 text-primary" />Activar videollamada</span><span className="block text-xs text-muted-foreground">Los asistentes podrán entrar a la videollamada dentro de la sala.</span></span>
              <Switch checked={d.video} onCheckedChange={(video) => up({ video })} aria-label="Activar videollamada" />
            </label>
          </Panel>
        </div>

        <div className="min-w-0 lg:sticky lg:top-4 lg:self-start">
          <Panel>
            <h3 className="font-bold">Resumen</h3>
            <p className="mt-3 inline-block rounded-md bg-secondary px-2 py-1 font-mono text-xs font-bold tracking-wide">ID {code}</p>
            <p className="mt-2 break-words text-lg font-bold">{d.name.trim() || "Sala sin nombre"}</p>
            <p className="text-sm text-muted-foreground">{d.type}{d.territory.trim() ? ` · ${d.territory.trim()}` : ""}</p>
            <dl className="mt-3 space-y-2 text-sm">
              {[["Ingreso", d.access === "libre" ? "Libre" : "Con aprobación"], ["Cupo", Number.isNaN(d.capacity) ? "—" : `${d.capacity} curules`], ["Sesión", d.when.trim() || "Sin fecha"], ["Turno de palabra", Number.isNaN(d.speakMin) ? "—" : `${d.speakMin} min`], ["Recompensa", `+${d.xp} XP`], ["Videollamada", d.video ? "Activada" : "Desactivada"]].map(([k, v]) => (
                <div key={k} className="grid grid-cols-[auto_minmax(0,1fr)] gap-3"><dt className="text-muted-foreground">{k}</dt><dd className="truncate text-right font-semibold">{v}</dd></div>
              ))}
            </dl>
            {tried && issues.length > 0 && <ul role="alert" className="mt-4 space-y-1 rounded-xl bg-coral/10 p-3 text-sm text-coral">{issues.map((issue) => <li key={issue}>{issue}</li>)}</ul>}
            <PrimaryBtn type="submit" className="mt-4 w-full">{room ? "Guardar cambios" : "Crear sala"}</PrimaryBtn>
            <GhostBtn type="button" className="mt-2 w-full" onClick={onClose}>Cancelar</GhostBtn>
          </Panel>
        </div>
      </div>
    </form>
  );
}

export function CouncilAdmin({ managing, onManage, onEnter, onSessionReset }: {
  /** ID de la sala abierta en gestión (viene de la URL). */
  managing: string | undefined;
  onManage: (roomId: string) => void;
  onEnter: (roomId: string) => void;
  /** La simulación de la sala se reinicia cuando el administrador inicia o finaliza la sesión. */
  onSessionReset: (roomId: string) => void;
}) {
  const app = useApp();
  const { rooms, requests, memberships } = app.council;
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [slot, setSlot] = useState({ label: "", when: "" });
  const room = rooms.find((r) => r.id === managing);
  const update = (fn: (c: CouncilState) => Partial<CouncilState>) => app.set((st) => ({ council: { ...st.council, ...fn(st.council) } }));
  const patchRoom = (id: string, fn: (r: CouncilRoom) => CouncilRoom) => update((c) => ({ rooms: c.rooms.map((r) => (r.id === id ? fn(r) : r)) }));
  const pendingOf = (id: string) => requests.filter((q) => q.roomId === id);

  const save = (draft: RoomDraft) => {
    if (room) {
      patchRoom(room.id, (r) => { const f = draftFields(draft); return { ...r, ...f, when: r.live ? r.when : f.when, bill: { ...r.bill, title: f.bill.title, summary: f.bill.summary, objective: f.bill.objective, rules: f.bill.rules } }; });
      toast.success(`Sala ${room.code} actualizada`);
    } else {
      const made = buildRoom(draft, rooms, { n: app.profile.name, cargo: "Administrador/a de sala" });
      update((c) => ({ rooms: [made, ...c.rooms], memberships: { ...c.memberships, [made.id]: { status: "miembro", role: "Presidente/a", by: "admin" } } }));
      patchRoom(made.id, (r) => ({ ...r, members: 1, taken: ["Presidente/a"] }));
      app.note(`Creaste la sala ${made.name} (${made.code})`);
      toast.success(`Sala creada con el ID ${made.code}`);
      onManage(made.id);
    }
    setEditing(false);
  };

  const decide = (req: JoinRequest, approve: boolean) => {
    const target = rooms.find((r) => r.id === req.roomId);
    if (!target) return;
    if (approve) {
      const res = approveRequest(target, req.role);
      if (!res.ok) { toast.error(res.error); return; }
      update((c) => ({
        rooms: c.rooms.map((r) => (r.id === target.id ? res.room : r)), requests: c.requests.filter((q) => q.id !== req.id),
        ...(req.own ? { memberships: { ...c.memberships, [target.id]: { status: "miembro" as const, role: req.role, by: "solicitud" as const } } } : {}),
      }));
      if (req.own) app.note(`Tu ingreso a ${target.name} fue aprobado`);
      toast.success(`${req.n} ingresa a ${target.name} como ${req.role}`);
    } else {
      update((c) => ({
        requests: c.requests.filter((q) => q.id !== req.id),
        ...(req.own ? { memberships: Object.fromEntries(Object.entries(c.memberships).filter(([key]) => key !== target.id)) } : {}),
      }));
      toast(`Solicitud de ${req.n} rechazada`);
    }
  };

  const toggleLive = (target: CouncilRoom) => {
    patchRoom(target.id, (r) => setRoomLive(r, !r.live));
    onSessionReset(target.id);
    toast(target.live ? `Sesión de ${target.name} finalizada` : `Sesión de ${target.name} iniciada`);
  };
  const toggleVideo = (target: CouncilRoom, video: boolean) => {
    patchRoom(target.id, (r) => ({ ...r, video }));
    toast(video ? `Videollamada activada en ${target.name}` : `Videollamada desactivada en ${target.name}`);
  };

  const codes = rooms.map((r) => r.code);
  if (managing === NEW_ROOM) return <RoomScreen codes={codes} room={undefined} onSave={save} onClose={() => onManage("")} />;
  if (room && editing) return <RoomScreen key={room.id} codes={codes} room={room} onSave={save} onClose={() => setEditing(false)} />;

  if (room) {
    const reqs = pendingOf(room.id);
    return (
      <div>
        <GhostBtn onClick={() => onManage("")}><ArrowLeft className="h-4 w-4" />Volver a la administración</GhostBtn>
        <div className="mt-4 rounded-2xl border bg-card p-4 shadow-soft sm:p-6">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-secondary px-2 py-1 font-mono text-xs font-bold tracking-wide">ID {room.code}</span>
            <Chip tone={room.live ? "coral" : "warning"}>{room.live ? "● En sesión" : "Programada"}</Chip>
            <Chip tone={room.access === "libre" ? "success" : "accent"}>{room.access === "libre" ? "Ingreso libre" : "Requiere aprobación"}</Chip>
            {room.video && <Chip tone="violet"><Video className="mr-1 h-3.5 w-3.5" />Videollamada</Chip>}
          </div>
          <h2 className="mt-3 text-2xl font-bold sm:text-3xl">{room.name}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{room.type} · {room.territory} · {room.members}/{room.capacity} curules</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <PrimaryBtn onClick={() => toggleLive(room)}>{room.live ? <Square className="h-4 w-4" /> : <Play className="h-4 w-4" />}{room.live ? "Finalizar sesión" : "Iniciar sesión ahora"}</PrimaryBtn>
            <GhostBtn onClick={() => setEditing(true)}><Pencil className="h-4 w-4" />Editar sala</GhostBtn>
            {canEnterRoom(memberships[room.id]) && <GhostBtn onClick={() => onEnter(room.id)}><DoorOpen className="h-4 w-4" />{room.live ? "Entrar a la sala" : "Recorrer la sala"}</GhostBtn>}
          </div>
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-3">
          <div className="min-w-0 space-y-5 lg:col-span-2">
            <Panel>
              <h3 className="flex items-center gap-2 font-bold"><Users className="h-4 w-4 text-primary" />Solicitudes de ingreso · {reqs.length}</h3>
              {reqs.length === 0 ? <p className="mt-3 text-sm text-muted-foreground">No hay solicitudes por revisar en esta sala.</p> : (
                <ul className="mt-3 space-y-3">
                  {reqs.map((req) => (
                    <li key={req.id} className="rounded-xl border p-3">
                      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                        <div className="min-w-0">
                          <p className="text-sm font-bold">{req.n}{req.own && <span className="ml-2 font-normal text-muted-foreground">(tu solicitud)</span>}</p>
                          <p className="mt-0.5 text-xs font-semibold text-primary">{COUNCIL_ROLE_INFO.find((i) => i.k === req.role)?.icon} Pide el rol: {req.role}</p>
                          {req.note && <p className="mt-1.5 text-sm text-muted-foreground">«{req.note}»</p>}
                        </div>
                        <div className="flex gap-2">
                          <PrimaryBtn className="flex-1" onClick={() => decide(req, true)} aria-label={`Aprobar a ${req.n}`}><Check className="h-4 w-4" />Aprobar</PrimaryBtn>
                          <GhostBtn className="flex-1" onClick={() => decide(req, false)} aria-label={`Rechazar a ${req.n}`}><X className="h-4 w-4" />Rechazar</GhostBtn>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>

            <Panel>
              <h3 className="flex items-center gap-2 font-bold"><CalendarDays className="h-4 w-4 text-primary" />Programación</h3>
              <ol className="mt-3 space-y-2">
                {room.schedule.map((item, index) => (
                  <li key={item.label + index} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 rounded-xl border p-3">
                    <div className="min-w-0"><p className="text-sm font-semibold">{item.label}</p><p className="mt-0.5 text-xs text-muted-foreground">{item.when}</p></div>
                    <Chip tone={item.state === "En curso" ? "coral" : item.state === "Realizada" ? "success" : "warning"}>{item.state}</Chip>
                    <button type="button" disabled={item.state === "En curso" || room.schedule.length === 1} aria-label={`Quitar ${item.label}`} onClick={() => patchRoom(room.id, (r) => ({ ...r, schedule: r.schedule.filter((_, i) => i !== index) }))} className="grid h-9 w-9 place-items-center rounded-lg text-muted-foreground hover:bg-accent disabled:opacity-30"><Trash2 className="h-4 w-4" /></button>
                  </li>
                ))}
              </ol>
              <form className="mt-4 grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end" onSubmit={(event) => {
                event.preventDefault();
                if (slot.label.trim().length < 3 || slot.when.trim().length < 3) { toast.error("Escribe el nombre de la sesión y su fecha y hora."); return; }
                patchRoom(room.id, (r) => ({ ...r, schedule: [...r.schedule, { label: slot.label.trim(), when: slot.when.trim(), state: "Programada" }], when: r.live || r.schedule.some((s) => s.state === "Programada") ? r.when : slot.when.trim() }));
                setSlot({ label: "", when: "" }); toast.success("Sesión agregada a la programación");
              }}>
                <div><label htmlFor="nueva-sesion" className={label}>Nueva sesión</label><input id="nueva-sesion" value={slot.label} onChange={(e) => setSlot({ ...slot, label: e.target.value })} maxLength={60} className={field} placeholder="Ej.: Segundo debate" /></div>
                <div><label htmlFor="nueva-fecha" className={label}>Fecha y hora</label><input id="nueva-fecha" value={slot.when} onChange={(e) => setSlot({ ...slot, when: e.target.value })} maxLength={40} className={field} placeholder="Ej.: Sáb 19 dic · 9:00 AM" /></div>
                <GhostBtn type="submit"><Plus className="h-4 w-4" />Agregar</GhostBtn>
              </form>
            </Panel>
          </div>

          <div className="min-w-0 space-y-5">
            <Panel>
              <label className="grid cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
                <span className="min-w-0"><span className="flex items-center gap-2 font-bold"><Video className="h-4 w-4 text-primary" />Videollamada</span><span className="mt-1 block text-xs text-muted-foreground">{room.video ? "Activada: los asistentes ven «Entrar a la videollamada» dentro de la sala." : "Desactivada: la sesión se lleva solo por texto."}</span></span>
                <Switch checked={Boolean(room.video)} onCheckedChange={(video) => toggleVideo(room, video)} aria-label={`Videollamada de ${room.name}`} />
              </label>
            </Panel>

            <Panel>
              <h3 className="font-bold">Roles y cupos</h3>
              <ul className="mt-3 space-y-2">
                {roleSeats(room).map((seat) => (
                  <li key={seat.k} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 rounded-xl border p-2.5 text-sm">
                    <span className="text-lg">{seat.icon}</span>
                    <span className="min-w-0"><span className="block font-semibold">{seat.k}</span><span className="block text-xs text-muted-foreground">{seat.k === "Concejal" ? `${seat.free} curules libres` : seat.free ? "Disponible" : "Ocupado"}</span></span>
                    {seat.k !== "Concejal" && seat.free === 0 && memberships[room.id]?.role !== seat.k && (
                      <button type="button" className="min-h-9 rounded-lg px-2 text-xs font-semibold text-primary hover:bg-accent" onClick={() => { patchRoom(room.id, (r) => ({ ...r, taken: r.taken.filter((t) => t !== seat.k), members: Math.max(0, r.members - 1) })); toast(`Rol ${seat.k} liberado`); }}>Liberar</button>
                    )}
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-xs text-muted-foreground">Al aprobar una solicitud, el rol pedido queda asignado. Libera un rol para volver a ofrecerlo.</p>
            </Panel>

            {room.own && (
              <Panel>
                <h3 className="font-bold">Eliminar sala</h3>
                <p className="mt-1 text-xs text-muted-foreground">Se borra del directorio junto con sus solicitudes.</p>
                <GhostBtn className="mt-3 w-full text-coral" onClick={() => {
                  if (!confirmDelete) { setConfirmDelete(true); return; }
                  update((c) => ({ rooms: c.rooms.filter((r) => r.id !== room.id), requests: c.requests.filter((q) => q.roomId !== room.id), memberships: Object.fromEntries(Object.entries(c.memberships).filter(([key]) => key !== room.id)) }));
                  setConfirmDelete(false); onManage(""); toast(`Sala ${room.code} eliminada`);
                }}><Trash2 className="h-4 w-4" />{confirmDelete ? "Confirmar: eliminar sala" : "Eliminar sala"}</GhostBtn>
              </Panel>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="grid gap-3 rounded-2xl border border-primary/20 bg-accent/50 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
        <div className="min-w-0">
          <p className="flex items-center gap-2 font-bold"><UserCog className="h-4 w-4 shrink-0 text-primary" />Administración de salas</p>
          <p className="mt-1 text-sm text-muted-foreground">Crea salas, programa sus sesiones, decide las solicitudes de ingreso y activa la videollamada. Vista de demostración: con cuentas reales solo la verán los administradores.</p>
        </div>
        <PrimaryBtn onClick={() => onManage(NEW_ROOM)}><Plus className="h-4 w-4" />Crear sala</PrimaryBtn>
      </div>

      <dl className="my-4 grid grid-cols-3 gap-2 text-center">
        {[["Salas", rooms.length], ["En sesión", rooms.filter((r) => r.live).length], ["Solicitudes", requests.length]].map(([name, value]) => (
          <div key={name} className="rounded-2xl bg-secondary p-3"><dd className="text-2xl font-bold text-primary">{value}</dd><dt className="text-xs text-muted-foreground">{name}</dt></div>
        ))}
      </dl>

      <ul className="space-y-3">
        {rooms.map((r) => {
          const n = pendingOf(r.id).length;
          return (
            <li key={r.id} className="grid gap-3 rounded-2xl border bg-card p-4 shadow-soft md:grid-cols-[minmax(0,1fr)_auto] md:items-center">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-secondary px-2 py-1 font-mono text-[11px] font-bold tracking-wide">{r.code}</span>
                  <Chip tone={r.live ? "coral" : "warning"}>{r.live ? "● En sesión" : "Programada"}</Chip>
                  {r.own && <Chip tone="success">Creada por ti</Chip>}
                  {n > 0 && <Chip tone="violet">{n} {n === 1 ? "solicitud" : "solicitudes"}</Chip>}
                </div>
                <h3 className="mt-2 truncate text-base font-bold">{r.name}</h3>
                <p className="mt-0.5 text-xs text-muted-foreground">{r.type} · {r.territory} · {r.members}/{r.capacity} curules · {r.when}</p>
              </div>
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 md:flex">
                <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold"><Switch checked={Boolean(r.video)} onCheckedChange={(video) => toggleVideo(r, video)} aria-label={`Videollamada de ${r.name}`} /><Video className="h-4 w-4 text-primary" />Videollamada</label>
                <GhostBtn onClick={() => onManage(r.id)} aria-label={`Gestionar ${r.name}`}>Gestionar</GhostBtn>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
