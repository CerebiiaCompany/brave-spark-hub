import {
  ArrowLeft, ArrowRight, BookOpen, CalendarDays, Check, CheckCircle2, Clock3,
  FileText, Gavel, Hand, Landmark, ListChecks, MessageSquare, ShieldCheck,
  Target, Trophy, Users, Vote,
} from "lucide-react";
import { Chip, GhostBtn, PageHeader, Panel, PrimaryBtn } from "@/components/ui-kit";
import { COUNCIL_ROLE_INFO, canEnterCouncil, type CouncilRoom } from "@/lib/council";
import { councilCan, type CouncilRole } from "@/lib/progress";

const STEPS = ["Sala", "Actividad", "Tu rol", "Preparación"];

export function CouncilOnboarding({
  rooms, room, step, setStep, onSelectRoom, role, onRole, read, onRead, enrolled, onEnter, onEnroll,
}: {
  rooms: CouncilRoom[];
  room: CouncilRoom;
  step: number;
  setStep: (step: number) => void;
  onSelectRoom: (id: string) => void;
  role: CouncilRole | null;
  onRole: (role: CouncilRole) => void;
  read: boolean;
  onRead: (read: boolean) => void;
  enrolled: boolean;
  onEnter: () => void;
  onEnroll: () => void;
}) {
  const canContinue = step === 0 || (step === 1 ? read : step === 2 ? role !== null : canEnterCouncil(read, role));
  const next = () => setStep(Math.min(3, step + 1));
  const selectedRole = COUNCIL_ROLE_INFO.find((item) => item.k === role);

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        eyebrow="Democracia en acción · Preparación"
        title="Antes de entrar al Concejo"
        desc="Conoce el reto, entiende las reglas y elige cómo participar. La actividad en vivo no empieza hasta que tú decidas."
        action={<Chip tone="gold"><Trophy className="mr-1 h-3.5 w-3.5" />Hasta +{room.xp + 120} XP</Chip>}
      />

      <ol aria-label="Progreso de preparación" className="mb-5 grid grid-cols-4 gap-1.5 sm:gap-3">
        {STEPS.map((label, index) => {
          const done = index < step;
          const current = index === step;
          return (
            <li key={label} className="min-w-0">
              <div className={`h-1.5 rounded-full ${index <= step ? "bg-primary" : "bg-secondary"}`} />
              <div className={`mt-2 flex items-center gap-1.5 text-[11px] font-semibold sm:text-sm ${current ? "text-primary" : done ? "text-success" : "text-muted-foreground"}`}>
                <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full text-[10px] ${current ? "bg-primary text-primary-foreground" : done ? "bg-success text-navy" : "bg-secondary"}`}>
                  {done ? <Check className="h-3 w-3" /> : index + 1}
                </span>
                <span className="truncate">{label}</span>
              </div>
            </li>
          );
        })}
      </ol>

      <Panel className="overflow-hidden p-0">
        <div className="p-4 sm:p-6 md:p-8">
          {step === 0 && (
            <section aria-labelledby="prep-room-title">
              <p className="text-xs font-semibold uppercase tracking-widest text-primary">Paso 1 de 4</p>
              <h2 id="prep-room-title" className="mt-2 text-xl font-bold sm:text-2xl">Elige tu sala</h2>
              <p className="mt-2 text-sm text-muted-foreground">Cada sala tiene un proyecto, una duración y una forma de participación distinta.</p>
              <div className="mt-5 grid gap-3 lg:grid-cols-3" role="radiogroup" aria-label="Salas disponibles">
                {rooms.map((item) => {
                  const selected = item.id === room.id;
                  return (
                    <button
                      key={item.id} type="button" role="radio" aria-checked={selected}
                      onClick={() => onSelectRoom(item.id)}
                      className={`relative min-w-0 rounded-2xl border p-4 text-left transition ${selected ? "border-primary bg-accent ring-2 ring-primary/20" : "bg-card hover:border-primary/40 hover:bg-accent/40"}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${selected ? "bg-primary text-primary-foreground" : "bg-secondary text-primary"}`}><Landmark className="h-5 w-5" /></span>
                        {selected && <span className="grid h-6 w-6 place-items-center rounded-full bg-primary text-primary-foreground"><Check className="h-4 w-4" /></span>}
                      </div>
                      <p className="mt-4 font-bold">{item.name}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{item.type}</p>
                      <div className="mt-4 space-y-2 text-xs">
                        <p className="flex items-center gap-2"><Users className="h-3.5 w-3.5 text-primary" />{item.members} asistentes</p>
                        <p className="flex items-center gap-2"><Clock3 className="h-3.5 w-3.5 text-primary" />{item.bill.duration} de actividad</p>
                        <p className="flex items-center gap-2"><Trophy className="h-3.5 w-3.5 text-primary" />+{item.xp} XP por completarla</p>
                      </div>
                      <div className="mt-4"><Chip tone={item.live ? "coral" : "warning"}>{item.live ? "Sesión disponible" : item.when}</Chip></div>
                    </button>
                  );
                })}
              </div>
              <div className="mt-6 grid gap-3 rounded-2xl bg-secondary p-4 sm:grid-cols-3">
                {[
                  { icon: BookOpen, title: "1. Prepárate", text: "Lee el proyecto y conoce tu rol." },
                  { icon: MessageSquare, title: "2. Participa", text: "Interviene, modera u observa." },
                  { icon: Vote, title: "3. Cierra", text: "Vota y revisa tus resultados." },
                ].map((item) => (
                  <div key={item.title} className="flex gap-3 sm:block">
                    <item.icon className="h-5 w-5 shrink-0 text-primary" />
                    <div><p className="text-sm font-bold sm:mt-2">{item.title}</p><p className="mt-0.5 text-xs text-muted-foreground">{item.text}</p></div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {step === 1 && (
            <section aria-labelledby="prep-brief-title">
              <p className="text-xs font-semibold uppercase tracking-widest text-primary">Paso 2 de 4 · {room.name}</p>
              <h2 id="prep-brief-title" className="mt-2 text-xl font-bold sm:text-2xl">Entiende la actividad</h2>
              <div className="mt-5 rounded-2xl border border-primary/20 bg-accent/50 p-4 sm:p-5">
                <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-primary"><FileText className="h-4 w-4" />Proyecto que se debatirá</p>
                <h3 className="mt-3 text-lg font-bold">{room.bill.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{room.bill.summary}</p>
              </div>
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <div className="rounded-2xl bg-secondary p-4">
                  <p className="flex items-center gap-2 text-sm font-bold"><Target className="h-4 w-4 text-primary" />Tu objetivo</p>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{room.bill.objective}</p>
                  <p className="mt-3 text-xs text-muted-foreground">Propone: {room.bill.author}</p>
                </div>
                <div className="rounded-2xl bg-secondary p-4">
                  <p className="flex items-center gap-2 text-sm font-bold"><Gavel className="h-4 w-4 text-primary" />Reglas de la sesión</p>
                  <ul className="mt-2 space-y-1.5 text-sm text-muted-foreground">{room.bill.rules.map((rule) => <li key={rule} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-success" />{rule}</li>)}</ul>
                </div>
              </div>
              <div className="mt-4 rounded-2xl border p-4">
                <p className="flex items-center gap-2 text-sm font-bold"><ListChecks className="h-4 w-4 text-primary" />Así avanzará el orden del día</p>
                <ol className="mt-3 grid gap-2 sm:grid-cols-5">
                  {room.agenda.map((item, index) => <li key={item} className="rounded-xl bg-secondary p-3 text-xs"><span className="font-bold text-primary">{index + 1}.</span><span className="mt-1 block font-semibold">{item}</span></li>)}
                </ol>
              </div>
              <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-xl border border-primary/30 bg-accent/40 p-4 text-sm font-medium">
                <input type="checkbox" checked={read} onChange={(event) => onRead(event.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--primary)]" />
                <span>Leí el proyecto, el objetivo y las reglas. Sé qué se espera de mi participación.</span>
              </label>
            </section>
          )}

          {step === 2 && (
            <section aria-labelledby="prep-role-title">
              <p className="text-xs font-semibold uppercase tracking-widest text-primary">Paso 3 de 4</p>
              <h2 id="prep-role-title" className="mt-2 text-xl font-bold sm:text-2xl">Elige cómo quieres participar</h2>
              <p className="mt-2 text-sm text-muted-foreground">No todos los roles hacen lo mismo. Revisa las acciones y la misión principal de cada uno.</p>
              <div className="mt-5 grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Roles de la simulación">
                {COUNCIL_ROLE_INFO.map((item) => {
                  const selected = item.k === role;
                  const permissions = councilCan(item.k);
                  const abilities = [permissions.speak && "Puede intervenir", permissions.vote && "Puede votar", permissions.moderate && "Dirige los turnos", permissions.agenda && "Gestiona la agenda", permissions.report && "Entrega un documento"].filter((ability): ability is string => Boolean(ability));
                  return (
                    <button key={item.k} type="button" role="radio" aria-checked={selected} onClick={() => onRole(item.k)}
                      className={`min-w-0 rounded-2xl border p-4 text-left transition ${selected ? "border-primary bg-accent ring-2 ring-primary/20" : "hover:border-primary/40 hover:bg-accent/40"}`}>
                      <div className="flex items-center gap-3">
                        <span className="text-2xl">{item.icon}</span>
                        <span className="min-w-0 flex-1 font-bold">{item.k}</span>
                        <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border ${selected ? "border-primary bg-primary text-primary-foreground" : "bg-background"}`}>{selected && <Check className="h-4 w-4" />}</span>
                      </div>
                      <p className="mt-2 text-sm text-muted-foreground">{item.d}</p>
                      <div className="mt-3 flex flex-wrap gap-1.5">{abilities.map((ability) => <span key={ability} className="rounded-full bg-secondary px-2 py-1 text-[11px] font-semibold">{ability}</span>)}</div>
                    </button>
                  );
                })}
              </div>
              {!role && <p className="mt-4 text-sm font-medium text-primary">Selecciona un rol para continuar.</p>}
            </section>
          )}

          {step === 3 && role && selectedRole && (
            <section aria-labelledby="prep-ready-title">
              <div className="text-center">
                <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-success/20 text-success"><CheckCircle2 className="h-8 w-8" /></span>
                <p className="mt-4 text-xs font-semibold uppercase tracking-widest text-primary">Paso 4 de 4</p>
                <h2 id="prep-ready-title" className="mt-2 text-xl font-bold sm:text-2xl">Tu participación está lista</h2>
                <p className="mx-auto mt-2 max-w-xl text-sm text-muted-foreground">Revisa este resumen. Al entrar verás claramente el punto actual y podrás pausar la actividad cuando necesites orientarte.</p>
              </div>
              <div className="mt-6 grid gap-3 sm:grid-cols-3">
                <div className="rounded-2xl bg-secondary p-4"><Landmark className="h-5 w-5 text-primary" /><p className="mt-3 text-xs text-muted-foreground">Sala</p><p className="mt-1 text-sm font-bold">{room.name}</p></div>
                <div className="rounded-2xl bg-secondary p-4"><span className="text-2xl">{selectedRole.icon}</span><p className="mt-2 text-xs text-muted-foreground">Tu rol</p><p className="mt-1 text-sm font-bold">{role}</p></div>
                <div className="rounded-2xl bg-secondary p-4"><Clock3 className="h-5 w-5 text-primary" /><p className="mt-3 text-xs text-muted-foreground">Duración estimada</p><p className="mt-1 text-sm font-bold">{room.bill.duration}</p></div>
              </div>
              <div className="mt-5 rounded-2xl border p-4 sm:p-5">
                <h3 className="font-bold">Cuando estés dentro</h3>
                <div className="mt-4 grid gap-4 sm:grid-cols-3">
                  <div className="flex gap-3"><Hand className="h-5 w-5 shrink-0 text-primary" /><div><p className="text-sm font-semibold">Sigue el momento actual</p><p className="mt-1 text-xs text-muted-foreground">La sala te indicará cuándo pedir la palabra o votar.</p></div></div>
                  <div className="flex gap-3"><ShieldCheck className="h-5 w-5 shrink-0 text-primary" /><div><p className="text-sm font-semibold">Respeta tu rol</p><p className="mt-1 text-xs text-muted-foreground">Solo verás disponibles las acciones que te corresponden.</p></div></div>
                  <div className="flex gap-3"><Trophy className="h-5 w-5 shrink-0 text-primary" /><div><p className="text-sm font-semibold">Completa misiones</p><p className="mt-1 text-xs text-muted-foreground">Suma XP y revisa el resultado al finalizar.</p></div></div>
                </div>
              </div>
              {!room.live && <p className="mt-4 flex items-start gap-2 rounded-xl bg-warning/10 p-3 text-sm"><CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-warning" />Esta sala está programada para {room.when.toLowerCase()}. Primero reservarás tu curul y luego podrás conocer la sala sin iniciar el debate.</p>}
            </section>
          )}
        </div>

        <div className="flex flex-col-reverse gap-3 border-t bg-secondary/40 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>{step > 0 && <GhostBtn className="w-full sm:w-auto" onClick={() => setStep(step - 1)}><ArrowLeft className="h-4 w-4" />Atrás</GhostBtn>}</div>
          {step < 3 ? (
            <PrimaryBtn className="w-full sm:w-auto" disabled={!canContinue} onClick={next}>
              {step === 0 ? "Conocer la actividad" : step === 1 ? "Elegir mi rol" : "Revisar preparación"}<ArrowRight className="h-4 w-4" />
            </PrimaryBtn>
          ) : (
            <PrimaryBtn className="w-full sm:w-auto" disabled={!canContinue} onClick={room.live ? onEnter : onEnroll}>
              {room.live ? <><Landmark className="h-4 w-4" />Entrar a la sala</> : enrolled ? <><CheckCircle2 className="h-4 w-4" />Ver mi sala</> : <><CalendarDays className="h-4 w-4" />Reservar mi curul</>}
            </PrimaryBtn>
          )}
        </div>
      </Panel>
      <p className="mt-4 text-center text-xs text-muted-foreground">Podrás volver a esta guía desde la sala. Tu progreso de la sesión se conservará mientras no recargues la página.</p>
    </div>
  );
}
