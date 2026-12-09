// Demostración de la videollamada dentro de la sala: asistentes simulados, tu cámara real (opcional) y tamaño ajustable.
import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { Maximize2, Mic, MicOff, Minimize2, MoveHorizontal, PhoneOff, Video, VideoOff } from "lucide-react";
import { initials } from "@/lib/progress";
import { clampVideoSize, VIDEO_MIN_H } from "@/lib/council";

type Attendee = { n: string; role: string };
const base = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50";
const btn = `${base} border border-navy-foreground/25 bg-navy-foreground/10 hover:bg-navy-foreground/20`;
const iconBtn = "grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-navy-foreground/25 hover:bg-navy-foreground/15";
const TONES = ["from-bright/40", "from-violet/40", "from-gold/30", "from-coral/30"];
const MAX_TILES = 11;
const DEFAULT_H = 380;
/** Ancho mínimo que conserva la sala cuando la videollamada se estira. */
const MIN_CHAMBER_W = 360;

export function CouncilVideoDemo({ enabled, roomName, me, people, speaker, onExtraChange }: {
  /** El administrador activó la videollamada en esta sala. */
  enabled: boolean; roomName: string; me: string; people: Attendee[];
  /** Quien tiene la palabra en la sala ("Tú" si eres tú). */
  speaker: string | null;
  /** Píxeles que la videollamada le pide a la sala para estirarse (0 = tamaño normal). */
  onExtraChange: (extra: number) => void;
}) {
  const [joined, setJoined] = useState(false);
  const [mic, setMic] = useState(false);
  const [cam, setCam] = useState(false);
  const [notice, setNotice] = useState("");
  // Tamaño: `extra` son los píxeles que la ventana se estira hacia la izquierda, fuera de su columna.
  const [size, setSize] = useState<{ extra: number; h: number | null }>({ extra: 0, h: null });
  const wrapRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const drag = useRef<{ x: number; extra: number } | null>(null);
  const extraRef = useRef(0);
  extraRef.current = size.extra;

  const stopCam = () => { streamRef.current?.getTracks().forEach((t) => t.stop()); streamRef.current = null; setCam(false); };
  useEffect(() => () => { streamRef.current?.getTracks().forEach((t) => t.stop()); }, []);
  useEffect(() => { if (cam && videoRef.current) videoRef.current.srcObject = streamRef.current; }, [cam, joined]);
  useEffect(() => { if (!enabled && joined) { stopCam(); setJoined(false); } }, [enabled, joined]);

  const limits = () => {
    const wrap = wrapRef.current;
    const bounds = wrap?.closest<HTMLElement>("[data-video-bounds]");
    // La columna ya creció `extra`; lo que queda libre es lo que la sala puede ceder sin bajar de su ancho mínimo.
    const baseW = wrap ? wrap.offsetWidth - extraRef.current : 0;
    const sideBySide = wrap && bounds ? bounds.clientWidth - wrap.offsetWidth > 40 : false;
    return { maxExtra: wrap && bounds && sideBySide ? Math.max(0, bounds.clientWidth - baseW - 24 - MIN_CHAMBER_W) : 0, maxH: Math.max(VIDEO_MIN_H, window.innerHeight - 96) };
  };
  const resize = (extra: number) => setSize(clampVideoSize({ extra, h: DEFAULT_H }, limits()));
  useEffect(() => { onExtraChange(joined ? size.extra : 0); }, [joined, size.extra, onExtraChange]);
  useEffect(() => () => onExtraChange(0), [onExtraChange]);
  useEffect(() => {
    const onResize = () => setSize((cur) => (cur.h === null ? cur : clampVideoSize({ extra: cur.extra, h: DEFAULT_H }, limits())));
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const toggleCam = async () => {
    if (cam) { stopCam(); return; }
    try {
      streamRef.current = await navigator.mediaDevices.getUserMedia({ video: { width: 640 } });
      setCam(true); setNotice("");
    } catch { setNotice("No pudimos usar tu cámara. Revisa los permisos del navegador; puedes seguir en la llamada sin video."); }
  };
  const leave = () => { stopCam(); setJoined(false); setMic(false); setNotice(""); setSize({ extra: 0, h: null }); };

  const onDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, extra: size.extra };
  };
  const onMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (d) resize(d.extra + (d.x - e.clientX));
  };
  const onKey = (e: ReactKeyboardEvent<HTMLButtonElement>) => {
    const step = { ArrowLeft: 40, ArrowRight: -40 }[e.key];
    if (!step) return;
    e.preventDefault();
    resize(size.extra + step);
  };
  const big = size.extra > 0;
  const toggleBig = () => { if (big) setSize({ extra: 0, h: DEFAULT_H }); else resize(limits().maxExtra); };

  // El orador actual siempre aparece en la llamada.
  const shown = people.slice(0, MAX_TILES);
  const talking = people.find((p) => p.n === speaker);
  if (talking && !shown.includes(talking)) shown[shown.length - 1] = talking;
  const hidden = people.length - shown.length;

  return (
    <div ref={wrapRef} className="min-w-0">
      <section ref={boxRef} aria-label="Videollamada de la sala" style={joined ? { height: size.h ?? undefined } : undefined}
        className={`bg-chamber relative flex flex-col rounded-2xl p-3 text-navy-foreground shadow-lift sm:p-4 ${size.extra > 0 ? "ring-2 ring-gold/60" : ""}`}>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-sm font-bold"><Video className="h-4 w-4 shrink-0 text-gold" /><span className="truncate">Videollamada</span><span className="shrink-0 rounded-full bg-gold px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-navy">Demostración</span></p>
            <p className="mt-0.5 truncate text-xs opacity-80">{joined ? `${people.length + 1} en la llamada · ${roomName}` : enabled ? "Mira cómo se vería la sesión con cámara y micrófono." : "El administrador aún no la activa en esta sala."}</p>
          </div>
          {joined && <button type="button" className={`${iconBtn} max-lg:hidden`} onClick={toggleBig} aria-label={big ? "Volver al tamaño normal" : "Agrandar la videollamada"} title={big ? "Tamaño normal" : "Agrandar"}>{big ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}</button>}
        </div>

        {!joined && enabled && <button type="button" className={`${base} mt-3 w-full bg-gold text-navy hover:bg-gold/90`} onClick={() => { setJoined(true); setSize({ extra: 0, h: DEFAULT_H }); }}><Video className="h-4 w-4" />Entrar a la videollamada</button>}

        {joined && (
          <>
            <ul className="mt-3 grid min-h-0 flex-1 auto-rows-[minmax(5rem,1fr)] grid-cols-[repeat(auto-fill,minmax(7rem,1fr))] gap-2 overflow-y-auto">
              <li className={`relative min-h-20 overflow-hidden rounded-xl bg-navy-foreground/10 ${speaker === "Tú" ? "ring-2 ring-gold" : ""}`}>
                {cam ? <video ref={videoRef} autoPlay muted playsInline className="absolute inset-0 h-full w-full -scale-x-100 object-cover" />
                  : <span className="absolute inset-0 grid place-items-center"><span className="grid h-11 w-11 place-items-center rounded-full bg-gold text-sm font-bold text-navy">{initials(me)}</span></span>}
                <span className="absolute bottom-1 left-1 flex max-w-[92%] items-center gap-1 rounded-md bg-navy/80 px-1.5 py-0.5 text-[11px] font-semibold">{mic ? <Mic className="h-3 w-3 shrink-0 text-gold" /> : <MicOff className="h-3 w-3 shrink-0 opacity-70" />}<span className="truncate">Tú</span></span>
              </li>
              {shown.map((p, i) => {
                const on = p.n === speaker;
                return (
                  <li key={p.n} className={`relative min-h-20 overflow-hidden rounded-xl bg-linear-to-br ${TONES[i % TONES.length]} to-navy-foreground/5 ${on ? "ring-2 ring-gold" : ""}`}>
                    <span className="absolute inset-0 grid place-items-center"><span className={`grid h-11 w-11 place-items-center rounded-full bg-navy-foreground/15 text-sm font-bold ${on ? "animate-pulse" : ""}`}>{initials(p.n)}</span></span>
                    <span className="absolute bottom-1 left-1 flex max-w-[92%] items-center gap-1 rounded-md bg-navy/80 px-1.5 py-0.5 text-[11px] font-semibold">{on ? <Mic className="h-3 w-3 shrink-0 text-gold" /> : <MicOff className="h-3 w-3 shrink-0 opacity-70" />}<span className="truncate">{p.n}</span></span>
                    {p.role !== "Concejal" && <span className="absolute right-1 top-1 max-w-[92%] truncate rounded-md bg-navy/70 px-1.5 py-0.5 text-[10px]">{p.role}</span>}
                  </li>
                );
              })}
              {hidden > 0 && <li className="grid min-h-20 place-items-center rounded-xl bg-navy-foreground/10 text-sm font-bold">+{hidden} más</li>}
            </ul>
            {notice && <p role="status" className="mt-2 rounded-xl bg-navy-foreground/10 p-2 text-xs">{notice}</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className={btn} aria-pressed={mic} aria-label={mic ? "Silenciar micrófono" : "Activar micrófono"} onClick={() => setMic(!mic)}>{mic ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}</button>
              <button type="button" className={btn} aria-pressed={cam} aria-label={cam ? "Apagar cámara" : "Encender cámara"} onClick={toggleCam}>{cam ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />}</button>
              <button type="button" className={`${base} ml-auto bg-coral text-navy hover:bg-coral/90`} onClick={leave}><PhoneOff className="h-4 w-4" />Salir</button>
            </div>
            <p className="mt-2 text-[11px] opacity-75 lg:pl-8">Asistentes simulados.<span className="max-lg:hidden"> Arrastra la esquina hacia la izquierda para ensancharla.</span></p>
            <button type="button" aria-label="Ensanchar la videollamada (arrastra o usa las flechas izquierda y derecha)" title="Arrastra para ensanchar" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }} onKeyDown={onKey}
              className="absolute bottom-0 left-0 grid h-10 w-10 cursor-ew-resize max-lg:hidden touch-none place-items-center rounded-bl-2xl rounded-tr-xl text-gold hover:bg-navy-foreground/15 focus-visible:outline-2 focus-visible:outline-gold">
              <MoveHorizontal className="h-4 w-4" />
            </button>
          </>
        )}
      </section>
    </div>
  );
}
