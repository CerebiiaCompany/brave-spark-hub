import { describe, expect, it } from "vitest";
import { buildRoster, canEnterCouncil, hemicycle, MESA_ROLES } from "@/lib/council";

describe("preparación del Concejo", () => {
  it("exige leer la ficha y elegir un rol antes de abrir la simulación", () => {
    expect(canEnterCouncil(false, null)).toBe(false);
    expect(canEnterCouncil(true, null)).toBe(false);
    expect(canEnterCouncil(false, "Concejal")).toBe(false);
    expect(canEnterCouncil(true, "Concejal")).toBe(true);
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
