import { describe, expect, it } from "vitest";
import { buildRoster, canEnterRoom, freeSeats, hemicycle, MESA_ROLES, requestJoin, roleSeats } from "@/lib/council";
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
