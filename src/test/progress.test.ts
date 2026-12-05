import { describe, expect, it } from "vitest";
import { budgetIssues, councilCan, levelFor } from "@/lib/progress";

describe("niveles", () => {
  it("2.450 XP es nivel 6 con 78% de avance", () => {
    expect(levelFor(2450)).toMatchObject({ level: 6, progress: 78 });
  });
  it("sube a nivel 7 al llegar a 2.560 XP", () => {
    expect(levelFor(2559).level).toBe(6);
    expect(levelFor(2560).level).toBe(7);
  });
});

describe("roles del Concejo", () => {
  it("el veedor observa: no vota ni interviene", () => {
    expect(councilCan("Veedor/a ciudadano")).toMatchObject({ vote: false, speak: false, report: true });
  });
  it("el secretario lleva el orden del día pero no vota", () => {
    expect(councilCan("Secretario/a")).toMatchObject({ vote: false, agenda: true });
  });
  it("solo la presidencia da la palabra", () => {
    expect(councilCan("Presidente/a").moderate).toBe(true);
    expect(councilCan("Concejal").moderate).toBe(false);
    expect(councilCan("Concejal").vote).toBe(true);
  });
});

describe("presupuesto", () => {
  const items = [{ k: "a", l: "Educación", min: 15 }, { k: "b", l: "Salud", min: 12 }];
  it("debe sumar exactamente 100%", () => {
    expect(budgetIssues({ a: 50, b: 40 }, items)).toEqual(["Te falta asignar 10%"]);
    expect(budgetIssues({ a: 60, b: 40 }, items)).toEqual([]);
  });
  it("rechaza sectores bajo su mínimo", () => {
    expect(budgetIssues({ a: 90, b: 10 }, items)).toEqual(["Bajo el mínimo: Salud"]);
  });
});
