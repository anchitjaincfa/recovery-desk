/** Typed facade over the browser-loaded decision core; no duplicate rules. */
import { assessWorkout as coreAssessWorkout, evaluate as coreEvaluate, contextKind as coreContextKind,
  RULESET_VERSION as coreVersion } from "../decision-core.js";

export const RULESET_VERSION: string = coreVersion;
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
export type DemoDay = {
  type: Intensity | "long";
  plan?: string;
  sport?: string;
  durationMinutes?: number;
  now?: string;
  wearable?: WearableData;
  context?: "ill" | "sore";
};
export type DemoDecision = {
  state: "proceed" | "modify" | "replace" | "rest";
  title: string;
  summary: string;
  action: string;
  reasons: string[];
  rule: string;
  confidence: string;
  assessment: Assessment;
};
export const assessWorkout = coreAssessWorkout as
  (plan: PlannedWorkout, wearable: WearableData, now: string) => Assessment;
export const evaluate = coreEvaluate as
  (input: { day: DemoDay; replies?: string[] }) => DemoDecision;
export const contextKind = coreContextKind as (text: string) => string;
