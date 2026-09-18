import { describe, expect, it } from "vitest";
import { assessWorkout, evaluate, contextKind, type PlannedWorkout, type WearableData } from "./engine";

const now = "2026-09-17T12:00:00.000Z";
const plan: PlannedWorkout = { sport: "running", durationMinutes: 60, intensity: "hard" };
const measuredAt = "2026-09-17T08:00:00.000Z";
const good: WearableData = {
  sleepHours: { value: 8, measuredAt },
  restingHrDeltaBpm: { value: 0, measuredAt, baselineDays: 30 },
  hrvDeltaPercent: { value: 0, measuredAt, baselineDays: 30 },
  recentLoadRatio: { value: 1, measuredAt, baselineDays: 30 },
};

describe("assessWorkout", () => {
  it("is deterministic and does not exceed the plan", () => {
    const first = assessWorkout(plan, good, now);
    expect(assessWorkout(plan, good, now)).toEqual(first);
    expect(first.band).toBe("typical");
    expect(first.adjustment).toBe("as_planned");
    expect(first.confidence).toBe("high");
  });

  it("treats a cold start as insufficient rather than poor or excellent readiness", () => {
    const result = assessWorkout(plan, {}, now);
    expect(result.band).toBe("insufficient_data");
    expect(result.confidence).toBe("insufficient");
    expect(result.adjustment).toBe("as_planned");
    expect(result.inputsMissing).toHaveLength(4);
  });

  it("discounts old, future, and invalid readings", () => {
    const result = assessWorkout(plan, {
      sleepHours: { value: 8, measuredAt: "2026-09-10T08:00:00.000Z" },
      restingHrDeltaBpm: { value: 0, measuredAt: "2026-09-18T08:00:00.000Z", baselineDays: 30 },
      hrvDeltaPercent: { value: Number.NaN, measuredAt, baselineDays: 30 },
      recentLoadRatio: { value: -1, measuredAt, baselineDays: 30 },
    }, now);
    expect(result.band).toBe("insufficient_data");
    expect(result.inputsStale).toEqual(["sleepHours"]);
    expect(result.inputsInvalid).toEqual(["restingHrDeltaBpm", "hrvDeltaPercent", "recentLoadRatio"]);
  });

  it("does not trust short baselines", () => {
    const result = assessWorkout(plan, {
      restingHrDeltaBpm: { value: 12, measuredAt, baselineDays: 3 },
    }, now);
    expect(result.band).toBe("insufficient_data");
    expect(result.factors[0].detail).toContain("too short");
  });

  it("uses caution flags to reduce hard sessions without diagnosing", () => {
    const result = assessWorkout(plan, {
      ...good,
      sleepHours: { value: 4.5, measuredAt },
      hrvDeltaPercent: { value: -25, measuredAt, baselineDays: 30 },
    }, now);
    expect(result.band).toBe("lower_than_usual");
    expect(result.adjustment).toBe("easy_only");
    expect(result.factors.filter(f => f.impact === "caution").map(f => f.metric))
      .toEqual(["sleepHours", "hrvDeltaPercent"]);
    expect(JSON.stringify(result)).not.toMatch(/diagnos|illness|infection|overtrain|arrhythmia/i);
  });

  it("never recommends above easy for an easy planned workout", () => {
    const result = assessWorkout({ ...plan, intensity: "easy" }, {
      sleepHours: { value: 4, measuredAt },
    }, now);
    expect(result.adjustment).toBe("as_planned");
    expect(result.band).toBe("lower_than_usual");
  });

  it("makes worsening a single signal non-improving", () => {
    const scores = [8, 7, 6, 5, 4].map(value =>
      assessWorkout(plan, { sleepHours: { value, measuredAt } }, now));
    const caution = { as_planned: 0, reduce_intensity: 1, easy_only: 2 };
    for (let i = 1; i < scores.length; i++) {
      expect(caution[scores[i].adjustment]).toBeGreaterThanOrEqual(caution[scores[i - 1].adjustment]);
    }
  });

  it("never increases confidence when a signal is removed", () => {
    const rank = { insufficient: 0, low: 1, moderate: 2, high: 3 };
    for (const key of Object.keys(good) as (keyof WearableData)[]) {
      const reduced = { ...good };
      delete reduced[key];
      expect(rank[assessWorkout(plan, reduced, now).confidence])
        .toBeLessThanOrEqual(rank[assessWorkout(plan, good, now).confidence]);
    }
  });

  it("keeps severe outliers cautious while flagging device data", () => {
    const result = assessWorkout(plan, {
      restingHrDeltaBpm: { value: 31, measuredAt, baselineDays: 30 },
    }, now);
    expect(result.band).toBe("lower_than_usual");
    expect(result.adjustment).toBe("easy_only");
    expect(result.inputsInvalid).toEqual(["restingHrDeltaBpm"]);
  });

  it("rejects timezone-less timestamps", () => {
    expect(() => assessWorkout(plan, good, "2026-09-17T12:00:00")).toThrow(TypeError);
    const result = assessWorkout(plan, {
      sleepHours: { value: 8, measuredAt: "2026-09-17T08:00:00" },
    }, now);
    expect(result.inputsInvalid).toEqual(["sleepHours"]);
  });

  it("rejects invalid plans", () => {
    expect(() => assessWorkout({ ...plan, durationMinutes: -1 }, good, now)).toThrow(TypeError);
    expect(() => assessWorkout(plan, good, "not-a-date")).toThrow(TypeError);
  });
});

describe("browser decision integration", () => {
  const day = { type: "hard" as const, sport: "running", durationMinutes: 45, now,
    wearable: good };
  it("uses the tested assessment for the default call", () => {
    const result = evaluate({ day });
    expect(result.state).toBe("proceed");
    expect(result.assessment).toEqual(assessWorkout(plan, good, now));
  });
  it("lets reported context override wearable data", () => {
    expect(evaluate({ day, replies: ["I feel sick"] }).state).toBe("rest");
    expect(evaluate({ day, replies: ["My legs are sore"] }).state).toBe("replace");
    expect(evaluate({ day, replies: ["Only 20 min"] }).state).toBe("modify");
  });
  it("does not treat missing data as a green light", () => {
    const result = evaluate({ day: { ...day, wearable: {} } });
    expect(result.state).toBe("modify");
    expect(result.assessment.band).toBe("insufficient_data");
  });
});

describe("reply safety classification", () => {
  it("recognizes plain pain and common symptom reports", () => {
    for (const text of ["knee pain", "bad pain in my knee", "chest hurts", "tight chest", "flu", "covid", "nauseous"]) {
      expect(["ill", "pain"]).toContain(contextKind(text));
    }
  });
  it("does not treat embedded ill as illness", () => {
    for (const text of ["Achilles tight", "still sore", "feeling chilly"]) {
      expect(contextKind(text)).not.toBe("ill");
    }
  });
});
