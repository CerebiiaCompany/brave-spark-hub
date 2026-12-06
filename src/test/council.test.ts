import { describe, expect, it } from "vitest";
import { clampVideoSize, VIDEO_MIN_H, approveRequest, buildRoom, buildRoster, canEnterRoom, freeSeats, hemicycle, MESA_ROLES, requestJoin, roleSeats, roomDraftIssues, setRoomLive, type RoomDraft } from "@/lib/council";
import { COUNCIL_ROOMS } from "@/lib/council-rooms";

const room = { capacity: 14, members: 12, taken: ["Presidente/a" as const], access: "aprobacion" as const };
const note = "Quiero practicar el control ciudadano.";

describe("ingreso a una sala del Concejo", () => {
  it("solo entra quien tiene el ingreso asignado o aprobado", () => {
    expect(canEnterRoom(undefined)).toBe(false);
    expect(canEnterRoom({ status: "pendiente", role: "Concejal", by: "solicitud" })).toBe(false);
    expect(canEnterRoom({ status: "miembro", role: "Concejal", by: "admin" })).toBe(true);
  });

  it("muestra los cupos por rol: curules libres y un solo puesto por rol de mesa", () => {
    const seats = Object.fromEntries(roleSeats(room).map((seat) => [seat.k, seat.free]));
    expect(seats["Concejal"]).toBe(2);
    expect(seats["Presidente/a"]).toBe(0);
    expect(seats["Secretario/a"]).toBe(1);
    expect(freeSeats(room)).toBe(5);
  });

  it("exige rol con cupo, ficha leída y motivación cuando la sala requiere aprobación", () => {
    expect(requestJoin(room, undefined, { role: null, read: true, note }).ok).toBe(false);
    expect(requestJoin(room, undefined, { role: "Presidente/a", read: true, note }).ok).toBe(false);
    expect(requestJoin(room, undefined, { role: "Concejal", read: false, note }).ok).toBe(false);
    expect(requestJoin(room, undefined, { role: "Concejal", read: true, note: "corta" }).ok).toBe(false);
    expect(requestJoin(room, undefined, { role: "Concejal", read: true, note })).toEqual({ ok: true, membership: { status: "pendiente", role: "Concejal", by: "solicitud" } });
  });

  it("el ingreso libre une de inmediato y no admite solicitudes repetidas ni salas llenas", () => {
    const open = { ...room, access: "libre" as const };
    const joined = requestJoin(open, undefined, { role: "Ponente", read: true, note: "" });
    expect(joined).toEqual({ ok: true, membership: { status: "miembro", role: "Ponente", by: "solicitud" } });
    expect(requestJoin(open, { status: "miembro", role: "Ponente", by: "solicitud" }, { role: "Concejal", read: true, note: "" }).ok).toBe(false);
    const full = { ...open, members: 14, taken: [...MESA_ROLES] };
    expect(requestJoin(full, undefined, { role: "Concejal", read: true, note: "" }).ok).toBe(false);
  });

  it("cada sala del directorio tiene ID único, administrador, programación y cupo coherente", () => {
    expect(new Set(COUNCIL_ROOMS.map((r) => r.code)).size).toBe(COUNCIL_ROOMS.length);
    for (const r of COUNCIL_ROOMS) {
      expect(r.admins.length).toBeGreaterThan(0);
      expect(r.schedule.length).toBeGreaterThan(0);
      expect(r.capacity).toBeGreaterThanOrEqual(r.members);
      expect(r.agenda).toContain("Debate");
      expect(r.agenda).toContain("Votación");
    }
  });
});

describe("sala del Concejo", () => {
  it("el hemiciclo tiene una curul por concejal y todas caben en la sala", () => {
    for (const n of [8, 24, 36]) {
      const { seats } = hemicycle(n);
      expect(seats).toHaveLength(n);
      for (const s of seats) {
        expect(s.x).toBeGreaterThan(0); expect(s.x).toBeLessThan(100);
        expect(s.y).toBeGreaterThan(0); expect(s.y).toBeLessThan(100);
      }
    }
  });

  it("la sala reúne a todos los asistentes menos el usuario, con una sola mesa directiva", () => {
    const roster = buildRoster([{ n: "Laura Méndez", s: "En contra" }], 28, { yes: 14, no: 6, abstain: 2 }, 0);
    expect(roster).toHaveLength(27);
    expect(new Set(roster.map((p) => p.n)).size).toBe(27);
    for (const role of MESA_ROLES) expect(roster.filter((p) => p.role === role)).toHaveLength(1);
    expect(roster.find((p) => p.n === "Laura Méndez")?.lean).toBe("no");
  });
});

describe("administración de salas", () => {
  const draft: RoomDraft = {
    name: "Concejo Juvenil Pamplona", type: "Concejo municipal", territory: "Pamplona, Norte de Santander", access: "aprobacion", capacity: 20,
    title: "Proyecto 040 — Bibliotecas abiertas", summary: "", objective: "Debatir y votar el proyecto.", sessionLabel: "", when: "Vie 18 dic · 4:00 PM",
    speakMin: 2, xp: 120, video: true,
  };

  it("una sala no se guarda sin nombre, proyecto, fecha o con un cupo fuera de rango", () => {
    expect(roomDraftIssues(draft)).toEqual([]);
    expect(roomDraftIssues({ ...draft, name: "ab" })).toHaveLength(1);
    expect(roomDraftIssues({ ...draft, capacity: 4 })).toHaveLength(1);
    expect(roomDraftIssues({ ...draft, capacity: 61 })).toHaveLength(1);
    expect(roomDraftIssues({ ...draft, when: "" })).toHaveLength(1);
    expect(roomDraftIssues({ ...draft, title: "" })).toHaveLength(1);
    expect(roomDraftIssues({ ...draft, capacity: 10 }, 12)).toHaveLength(1);
  });

  it("la sala nueva recibe un ID único, queda programada, vacía y con el administrador que la creó", () => {
    const made = buildRoom(draft, COUNCIL_ROOMS, { n: "María González", cargo: "Administradora" });
    expect(made.code).toMatch(/^CS-PAM-\d{3}$/);
    expect(COUNCIL_ROOMS.some((r) => r.code === made.code || r.id === made.id)).toBe(false);
    expect(made.live).toBe(false);
    expect(made.members).toBe(0);
    expect(made.video).toBe(true);
    expect(made.speakSecs).toBe(120);
    expect(made.admins[0]?.n).toBe("María González");
    expect(freeSeats(made)).toBe(24);
  });

  it("aprobar una solicitud ocupa el cupo del rol y no se aprueba un rol ya ocupado", () => {
    const ok = approveRequest({ ...COUNCIL_ROOMS[1]! }, "Secretario/a");
    expect(ok.ok && ok.room.taken).toContain("Secretario/a");
    expect(ok.ok && ok.room.members).toBe(13);
    expect(approveRequest(COUNCIL_ROOMS[1]!, "Presidente/a").ok).toBe(false);
  });

  it("iniciar y finalizar la sesión actualiza la programación", () => {
    const started = setRoomLive(COUNCIL_ROOMS[5]!, true);
    expect(started.live).toBe(true);
    expect(started.schedule[0]?.state).toBe("En curso");
    const ended = setRoomLive(started, false);
    expect(ended.live).toBe(false);
    expect(ended.schedule[0]?.state).toBe("Realizada");
    expect(ended.when).toBe("Por programar");
  });
});

describe("ventana de videollamada", () => {
  it("al estirarla no se sale de la sala ni queda más pequeña que su espacio original", () => {
    const limits = { maxExtra: 500, maxH: 700 };
    expect(clampVideoSize({ extra: 900, h: 2000 }, limits)).toEqual({ extra: 500, h: 700 });
    expect(clampVideoSize({ extra: -50, h: 10 }, limits)).toEqual({ extra: 0, h: VIDEO_MIN_H });
    expect(clampVideoSize({ extra: 120, h: 480 }, limits)).toEqual({ extra: 120, h: 480 });
    expect(clampVideoSize({ extra: 120, h: 480 }, { maxExtra: 0, maxH: 700 }).extra).toBe(0);
  });
});
