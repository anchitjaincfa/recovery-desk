# Recovery Desk

Recovery Desk is a commitment-centered daily training decision assistant for adult amateur athletes. The intended experience is one concise morning SMS: **proceed, modify, replace, or rest**, with a reason and an easy way to reply with context. Its first public demo is a simulated phone and deterministic decision engine—not a live wearable connection or a clinical product.

## Product premise

Athletes often have a planned workout but lack a clear decision when sleep, recovery, soreness, illness, schedule, and motivation conflict. Recovery Desk should help them make an understandable, reversible decision while respecting their training commitment. It should not pretend that a wearable score is a diagnosis or that a model knows more than the athlete.

## First audience and first slice

The first audience is adults who already plan training sessions and use, or are interested in, a wearable. The initial scenario begins with a planned workout, a simulated wearable snapshot, and a short morning message. A user can reply with context (for example, soreness or time available); the demo updates the recommendation and explains what changed. The four action labels are stable, but advice must be specific to the planned session.

The demo uses clearly labeled sample data. There are **no live Oura, WHOOP, Apple Health, or SMS integrations** in the first slice. No personal health data is required to try it.

## Decision principles

- Commitment first: compare the recommendation with the workout the athlete intended to do.
- Explainability: show the input facts, freshness, rule/reason, and a lower-risk alternative.
- Determinism: identical normalized inputs and rule version produce the same result. Keep a testable decision trace.
- Uncertainty: missing, stale, or contradictory data lowers confidence; it must not be silently treated as healthy.
- Human agency: the athlete may override the suggestion, report context, or opt out. Never frame the result as medical clearance.
- Safety: explicit red-flag symptoms and possible acute illness route to conservative messaging and professional-care guidance, not workout optimization.

## Scope and delivery

See [PLAN.md](PLAN.md) for the architecture, phased roadmap, acceptance criteria, and staged integrations. See [PRIVACY_SAFETY.md](PRIVACY_SAFETY.md) for consent, data minimization, SMS handling, and safety boundaries.

## Status

This repository is private and under active development. The deployed UI, if provided, is a prototype. Its sample messages and sensor values are fictional. Production SMS and wearable authorization require separate implementation, review, and user consent.
