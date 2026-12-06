// Videollamada de una sala (Twilio Video). La librería solo se carga en el navegador al unirse.
import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Mic, MicOff, PhoneOff, Video, VideoOff } from "lucide-react";
import type { Participant, RemoteTrack, Room, LocalTrack } from "twilio-video";
import { getVideoToken } from "@/lib/video.functions";

type MediaTrack = RemoteTrack | LocalTrack;
const trackOf = (pub: object) => ("track" in pub ? (pub.track as MediaTrack | null) : null);
const base = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50";
const btn = `${base} border border-navy-foreground/25 bg-navy-foreground/10 hover:bg-navy-foreground/20`;

function Tile({ person, local }: { person: Participant; local: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const attach = (track: MediaTrack) => {
      if (track.kind === "data" || (local && track.kind === "audio")) return;
      const media = track.attach();
      media.className = "h-full w-full object-cover";
      el.appendChild(media);
    };
    const detach = (track: MediaTrack) => { if (track.kind !== "data") track.detach().forEach((m) => m.remove()); };
    person.tracks.forEach((pub) => { const t = trackOf(pub); if (t) attach(t); });
    person.on("trackSubscribed", attach);
    person.on("trackUnsubscribed", detach);
    return () => {
      person.off("trackSubscribed", attach);
      person.off("trackUnsubscribed", detach);
      person.tracks.forEach((pub) => { const t = trackOf(pub); if (t) detach(t); });
    };
  }, [person, local]);
  return (
    <li className="relative aspect-video overflow-hidden rounded-xl bg-navy-foreground/10">
      <div ref={ref} className="h-full w-full" />
      <span className="absolute bottom-1.5 left-1.5 max-w-[90%] truncate rounded-md bg-navy/80 px-2 py-0.5 text-xs font-semibold">{local ? "Tú" : person.identity}</span>
    </li>
  );
}

export function CouncilVideo({ code, roomName, identity }: { code: string; roomName: string; identity: string }) {
  const fetchToken = useServerFn(getVideoToken);
  const [status, setStatus] = useState<"idle" | "connecting" | "connected">("idle");
  const [message, setMessage] = useState("");
  const [people, setPeople] = useState<Participant[]>([]);
  const [mic, setMic] = useState(true);
  const [cam, setCam] = useState(true);
  const roomRef = useRef<Room | null>(null);

  const leave = () => { roomRef.current?.disconnect(); roomRef.current = null; setPeople([]); setStatus("idle"); };
  useEffect(() => () => { roomRef.current?.disconnect(); }, []);
  // Al cambiar de sala se cuelga la llamada anterior.
  useEffect(() => leave, [code]); // eslint-disable-line react-hooks/exhaustive-deps

  const join = async () => {
    setStatus("connecting"); setMessage("");
    try {
      const res = await fetchToken({ data: { room: code, identity } });
      if (!res.ok) {
        setStatus("idle");
        setMessage("La videollamada está activada en esta sala, pero la cuenta de Twilio aún no está conectada. Mientras tanto la sesión sigue por texto.");
        return;
      }
      const { connect } = await import("twilio-video");
      const room = await connect(res.token, { name: code, audio: true, video: { width: 640 } });
      roomRef.current = room;
      const sync = () => setPeople([...room.participants.values()]);
      room.on("participantConnected", sync);
      room.on("participantDisconnected", sync);
      room.on("disconnected", () => { roomRef.current = null; setPeople([]); setStatus("idle"); });
      sync(); setMic(true); setCam(true); setStatus("connected");
    } catch (error) {
      setStatus("idle");
      const name = error instanceof Error ? error.name : "";
      setMessage(name === "NotAllowedError" || name === "NotFoundError"
        ? "No pudimos usar tu cámara o micrófono. Revisa los permisos del navegador e inténtalo de nuevo."
        : "No fue posible conectar la videollamada. Inténtalo de nuevo en unos segundos.");
    }
  };

  const toggle = (kind: "audio" | "video") => {
    const me = roomRef.current?.localParticipant;
    if (!me) return;
    const on = kind === "audio" ? !mic : !cam;
    (kind === "audio" ? me.audioTracks : me.videoTracks).forEach((pub) => (on ? pub.track.enable() : pub.track.disable()));
    if (kind === "audio") setMic(on); else setCam(on);
  };

  const me = roomRef.current?.localParticipant;
  return (
    <section aria-label="Videollamada de la sala" className="bg-chamber rounded-2xl p-3 text-navy-foreground shadow-lift sm:p-4">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-sm font-bold"><Video className="h-4 w-4 shrink-0 text-gold" />Videollamada de la sala</p>
          <p className="mt-0.5 truncate text-xs opacity-80">{status === "connected" ? `${people.length + 1} en la llamada · ${roomName}` : "Activada por el administrador. Entra con cámara y micrófono."}</p>
        </div>
        {status !== "connected" && <button type="button" className={`${base} bg-gold text-navy hover:bg-gold/90`} disabled={status === "connecting"} onClick={join}>{status === "connecting" ? "Conectando…" : "Unirme con video"}</button>}
      </div>
      {message && <p role="status" className="mt-3 rounded-xl bg-navy-foreground/10 p-3 text-sm">{message}</p>}
      {status === "connected" && me && (
        <>
          <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            <Tile person={me} local />
            {people.map((p) => <Tile key={p.sid} person={p} local={false} />)}
          </ul>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className={btn} aria-pressed={!mic} onClick={() => toggle("audio")}>{mic ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}{mic ? "Silenciar" : "Activar micrófono"}</button>
            <button type="button" className={btn} aria-pressed={!cam} onClick={() => toggle("video")}>{cam ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />}{cam ? "Apagar cámara" : "Encender cámara"}</button>
            <button type="button" className={`${base} ml-auto bg-coral text-navy hover:bg-coral/90`} onClick={leave}><PhoneOff className="h-4 w-4" />Salir de la llamada</button>
          </div>
        </>
      )}
    </section>
  );
}
