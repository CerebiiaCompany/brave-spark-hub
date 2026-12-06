import { describe, expect, it } from "vitest";
import { budgetIssues } from "@/lib/progress";
import { GOV_ACTIVITIES, activityIssues, balanceCheck, blankActivity, buildActivity, duplicateActivity, goalPct, medalFor, metricValue, newRun, pendingDecisions, presentPlan, spreadRemainder } from "@/lib/government";

const item = (k: string, target: number, impact: number) => ({ k, l: k, goal: "", min: 0, target, impact: { aprob: impact, empleo: impact, seguridad: impact, bienestar: impact } });
const act = { items: [item("a", 50, 1), item("b", 50, 1)], events: [{ title: "", text: "", choices: [{ label: "", note: "", effect: { aprob: 10 } }, { label: "", note: "", effect: { aprob: -10 } }] as [never, never] }] };

describe("Laboratorio de Gobierno", () => {
  it("una meta se cumple al recibir su porcentaje objetivo y no pasa de 100%", () => {
    expect(goalPct({ k: "a", target: 20 }, { a: 10 })).toBe(50);
    expect(goalPct({ k: "a", target: 20 }, { a: 40 })).toBe(100);
  });

  it("los indicadores suman metas cumplidas y el efecto de las decisiones", () => {
    expect(metricValue(act, { alloc: { a: 50, b: 0 }, picks: [null] }, "aprob")).toBe(50);
    expect(metricValue(act, { alloc: { a: 50, b: 0 }, picks: [0] }, "aprob")).toBe(60);
    expect(metricValue(act, { alloc: { a: 50, b: 0 }, picks: [1] }, "empleo")).toBe(50);
  });

  it("el Concejo aprueba solo con mayoría de curules de bancadas satisfechas", () => {
    expect(presentPlan(act, { alloc: { a: 50, b: 50 }, picks: [0] })).toEqual({ score: 100, yes: 15, no: 0, approved: true });
    // Con 60 en todo, solo la bancada ciudadana (4 de 15 curules) llega a 70 gracias a la decisión.
    expect(presentPlan(act, { alloc: { a: 50, b: 10 }, picks: [0] })).toMatchObject({ yes: 4, no: 11, approved: false });
  });

  it("medallas: bronce desde 65, plata desde 72, oro desde 76", () => {
    expect(medalFor(64)).toBeNull();
    expect(medalFor(65)?.name).toBe("Bronce");
    expect(medalFor(72)?.name).toBe("Plata");
    expect(medalFor(76)?.name).toBe("Oro");
  });

  it("repartir lo que falta completa el 100% sin pasar el tope por sector", () => {
    const next = spreadRemainder([{ k: "a" }, { k: "b" }, { k: "c" }], { a: 58, b: 10, c: 10 });
    expect(next["a"]).toBeLessThanOrEqual(60);
    expect(Object.values(next).reduce((x, y) => x + y, 0)).toBe(100);
  });

  it("cada actividad empieza con un presupuesto válido y decisiones pendientes, y sus metas no caben todas en el 100%", () => {
    for (const a of GOV_ACTIVITIES) {
      const run = newRun(a);
      expect(budgetIssues(run.alloc, a.items)).toEqual([]);
      expect(pendingDecisions(run)).toBe(a.events.length);
      expect(a.items.reduce((sum, it) => sum + it.target, 0)).toBeGreaterThan(100);
      expect(a.items.reduce((sum, it) => sum + it.min, 0)).toBeLessThan(100);
    }
  });

  it("una actividad de muestra no tiene pendientes y una en blanco sí", () => {
    for (const a of GOV_ACTIVITIES) expect(activityIssues(a)).toEqual([]);
    expect(activityIssues(blankActivity()).length).toBeGreaterThan(0);
  });

  it("los mínimos legales no pueden sumar más de 100% ni superar la meta", () => {
    const base = GOV_ACTIVITIES[0]!;
    const high = { ...base, items: base.items.map((it) => ({ ...it, min: 30, target: 40 })) };
    expect(activityIssues(high).some((i) => i.includes("no pueden pasar de 100%"))).toBe(true);
    const inverted = { ...base, items: base.items.map((it, i) => (i === 0 ? { ...it, min: 40, target: 20 } : it)) };
    expect(activityIssues(inverted)).toContain("El mínimo legal de cada partida no puede superar su meta");
  });

  it("la prueba de equilibrio encuentra un plan aprobable en cada actividad de muestra", () => {
    for (const a of GOV_ACTIVITIES) {
      const bal = balanceCheck(a);
      expect(bal.approvable).toBe(true);
      expect(presentPlan(a, { alloc: bal.alloc!, picks: bal.picks! }).approved).toBe(true);
      expect(Object.values(bal.alloc!).reduce((x, y) => x + y, 0)).toBe(100);
      expect(budgetIssues(bal.alloc!, a.items)).toEqual([]);
    }
  });

  it("avisa cuando ningún plan es aprobable y cuando la actividad es demasiado fácil", () => {
    const base = GOV_ACTIVITIES[0]!;
    const harsh = { ...base, events: base.events.map((ev) => ({ ...ev, choices: ev.choices.map((c) => ({ ...c, effect: { aprob: -15, empleo: -15, seguridad: -15, bienestar: -15 } })) as typeof ev.choices })) };
    expect(balanceCheck(harsh).approvable).toBe(false);
    const easy = { ...base, items: base.items.map((it) => ({ ...it, min: 0, target: 5 })), events: base.events.map((ev) => ({ ...ev, choices: ev.choices.map((c) => ({ ...c, effect: {} })) as typeof ev.choices })) };
    expect(balanceCheck(easy).tooEasy).toBe(true);
  });

  it("una actividad nueva o duplicada recibe un identificador libre y la copia queda oculta", () => {
    const ids = GOV_ACTIVITIES.map((a) => a.id);
    const built = buildActivity({ ...GOV_ACTIVITIES[0]!, id: "", title: "  Nueva  ", published: false }, ids);
    expect(ids).not.toContain(built.id);
    expect(built.title).toBe("Nueva");
    const copy = duplicateActivity({ ...GOV_ACTIVITIES[0]!, published: true }, ids);
    expect(ids).not.toContain(copy.id);
    expect(copy.published).toBe(false);
  });
});
