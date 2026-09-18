/**
 * Deterministic, non-medical workout adjustment. This is a planning aid, not
 * a diagnosis or a substitute for the athlete's own perceived effort.
 */
export const RULESET_VERSION = "2026-09-17.1";

export type Intensity = "easy" | "moderate" | "hard";
export type Adjustment = "as_planned" | "reduce_intensity" | "easy_only";
export type Confidence = "insufficient" | "low" | "moderate" | "high";
export type Band = "insufficient_data" | "lower_than_usual" | "typical";
export type MetricName = "sleepHours" | "restingHrDeltaBpm" | "hrvDeltaPercent" | "recentLoadRatio";
export type Metric = { value: number; measuredAt: string; baselineDays?: number };
export type PlannedWorkout = { sport: string; durationMinutes: number; intensity: Intensity };
export type WearableData = Partial<Record<MetricName, Metric>>;
export type Factor = { metric: MetricName; impact: "caution" | "neutral"; detail: string };
export type Assessment = {
  band: Band;
  confidence: Confidence;
  adjustment: Adjustment;
  recommendation: string;
  factors: Factor[];
  inputsMissing: MetricName[];
  inputsStale: MetricName[];
  inputsInvalid: MetricName[];
  rulesetVersion: string;
};

const METRICS: MetricName[] = ["sleepHours", "restingHrDeltaBpm", "hrvDeltaPercent", "recentLoadRatio"];
const MAX_AGE_HOURS: Record<MetricName, number> = {
  sleepHours: 36,
  restingHrDeltaBpm: 48,
  hrvDeltaPercent: 48,
  recentLoadRatio: 72,
};
const RANGES: Record<MetricName, [number, number]> = {
  sleepHours: [0, 14],
  restingHrDeltaBpm: [-30, 30],
  hrvDeltaPercent: [-80, 200],
  recentLoadRatio: [0, 3],
};
const ISO_WITH_ZONE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;
const validTime = (value: string) => typeof value === "string" && ISO_WITH_ZONE.test(value) && Number.isFinite(Date.parse(value));

const COPY: Record<Adjustment, string> = {
  as_planned: "Use your planned session and adjust to how you feel.",
  reduce_intensity: "Consider a lighter version of your planned session; adjust to how you feel.",
  easy_only: "Consider an easy session or rest instead of the planned intensity; adjust to how you feel.",
};

function validPlan(plan: PlannedWorkout): boolean {
  return typeof plan?.sport === "string" && plan.sport.trim().length > 0 &&
    Number.isFinite(plan.durationMinutes) && plan.durationMinutes > 0 && plan.durationMinutes <= 1440 &&
    ["easy", "moderate", "hard"].includes(plan.intensity);
}

function penalty(name: MetricName, value: number): number {
  switch (name) {
    case "sleepHours": return value < 5 ? 3 : value < 6.5 ? 2 : value < 7 ? 1 : 0;
    case "restingHrDeltaBpm": return value >= 10 ? 3 : value >= 6 ? 2 : value >= 3 ? 1 : 0;
    case "hrvDeltaPercent": return value <= -30 ? 3 : value <= -20 ? 2 : value <= -10 ? 1 : 0;
    case "recentLoadRatio": return value >= 1.8 ? 2 : value >= 1.4 ? 1 : 0;
  }
}

function description(name: MetricName, value: number): string {
  switch (name) {
    case "sleepHours": return value < 7 ? "Recorded sleep was shorter than the planning reference." : "Recorded sleep did not add a caution flag.";
    case "restingHrDeltaBpm": return value >= 3 ? "Resting heart rate was above your supplied baseline." : "Resting heart rate did not add a caution flag.";
    case "hrvDeltaPercent": return value <= -10 ? "HRV was below your supplied baseline." : "HRV did not add a caution flag.";
    case "recentLoadRatio": return value >= 1.4 ? "Recent load was elevated relative to the supplied comparison." : "Recent load did not add a caution flag.";
  }
}

/** Pass the planning timestamp explicitly. No clock, I/O, or mutable state is read. */
export function assessWorkout(plan: PlannedWorkout, wearable: WearableData, now: string): Assessment {
  if (!validPlan(plan) || !validTime(now) || !wearable || typeof wearable !== "object") {
    throw new TypeError("Invalid workout, wearable data, or planning timestamp.");
  }
  const reference = Date.parse(now);
  const factors: Factor[] = [];
  const inputsMissing: MetricName[] = [];
  const inputsStale: MetricName[] = [];
  const inputsInvalid: MetricName[] = [];
  let score = 0;
  let reliableCount = 0;

  for (const name of METRICS) {
    const metric = wearable[name];
    if (!metric) { inputsMissing.push(name); continue; }
    const measured = validTime(metric.measuredAt) ? Date.parse(metric.measuredAt) : Number.NaN;
    const [min, max] = RANGES[name];
    if (!Number.isFinite(metric.value) ||
        !Number.isFinite(measured) || measured > reference ||
        (metric.baselineDays !== undefined && (!Number.isInteger(metric.baselineDays) || metric.baselineDays < 0))) {
      inputsInvalid.push(name);
      continue;
    }
    // Severe outliers cannot make a recommendation less cautious.
    const severeOutlier = name === "sleepHours" || name === "hrvDeltaPercent"
      ? metric.value < min : metric.value > max;
    const benignOutlier = name === "sleepHours" || name === "hrvDeltaPercent"
      ? metric.value > max : metric.value < min;
    if (benignOutlier) { inputsInvalid.push(name); continue; }
    if (severeOutlier) inputsInvalid.push(name);
    const assessedValue = Math.max(min, Math.min(max, metric.value));
    const ageHours = (reference - measured) / 3_600_000;
    if (ageHours > MAX_AGE_HOURS[name]) { inputsStale.push(name); continue; }
    if (name !== "sleepHours" && (metric.baselineDays ?? 0) < 14) {
      factors.push({ metric: name, impact: "neutral", detail: "Baseline history is too short to use this signal." });
      continue;
    }
    reliableCount++;
    const impact = penalty(name, assessedValue);
    score += impact;
    factors.push({
      metric: name,
      impact: impact > 0 ? "caution" : "neutral",
      detail: severeOutlier
        ? "Reading was outside the expected range in a cautious direction; verify the device data."
        : description(name, assessedValue),
    });
  }

  const confidence: Confidence = reliableCount === 0 ? "insufficient" :
    reliableCount === 1 ? "low" : reliableCount === 2 ? "moderate" : "high";
  const band: Band = score >= 3 ? "lower_than_usual" : reliableCount < 2 ? "insufficient_data" : "typical";
  const adjustment: Adjustment = band === "lower_than_usual"
    ? (plan.intensity === "hard" ? "easy_only" : plan.intensity === "moderate" ? "reduce_intensity" : "as_planned")
    : "as_planned";
  const prefix = confidence === "insufficient"
    ? "There is not enough current, reliable wearable data to assess readiness. "
    : confidence === "low" ? "This assessment uses limited current data. " : "";
  const easyCaution = band === "lower_than_usual" && plan.intensity === "easy"
    ? "Your current signals suggest extra caution even with an easy plan. " : "";
  return {
    band, confidence, adjustment, recommendation: prefix + easyCaution + COPY[adjustment],
    factors, inputsMissing, inputsStale, inputsInvalid, rulesetVersion: RULESET_VERSION,
  };
}
