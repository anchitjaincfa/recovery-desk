# Recovery Desk: product and delivery plan

## 1. Outcome and boundaries

Build a commitment-centered training decision service for **adult amateur athletes with a planned workout**. The daily output is one concise morning message recommending **proceed, modify, replace, or rest**. The athlete can reply with context, see why the recommendation changed, and retain the final choice. This is training decision support, not diagnosis, treatment, emergency response, or medical clearance.

The source brief is the September 17 Ideabrowser email as interpreted in project discussion: a daily health decision text message informed by wearable data (Oura, Apple, WHOOP), reply-based context/goals, and possible community features. Specific implementation choices below are project design decisions, not claims that the email specified them. The first release is a simulated phone demo using fictional data; live integrations are staged and gated.

## 2. Product requirements

### Daily loop
1. Athlete records a planned session: type, duration, intensity, timing, priority, and flexibility.
2. Ingest or simulate a timestamped wearable snapshot and athlete-provided context.
3. Normalize values into a provider-neutral schema, preserving provenance, units, and freshness.
4. Apply safety gates, then a deterministic versioned rules engine.
5. Produce one action, session-specific adjustment, plain-language reason, uncertainty note, and optional reply prompt.
6. Parse or collect a reply, confirm ambiguous meaning, recompute, and show the change.
7. Log delivery, interaction, override, and feedback only with consent and minimum necessary retention.

### Inputs and outputs
Inputs: planned workout, recent sleep/recovery/readiness signals, recent load when available, baseline/individual trend where valid, soreness, illness symptoms, stress, time constraints, preferences, and data freshness. A missing provider metric remains missing; do not invent a cross-device score. Output must include action, suggested next step, rationale, inputs used, freshness/confidence, rule version, and whether human input superseded a wearable signal.

### Experience
The prototype should offer a polished home/dashboard, simulated phone conversation, plan editing, scenario selection, reply interaction, decision explanation, data-source/freshness state, and settings/consent preview. Include normal, low-recovery, conflicting-data, stale/missing-data, and symptom scenarios. Make sample data unmistakable. Support keyboard and mobile layouts and avoid color-only status.

## 3. Architecture

`UI -> plan/context state -> normalized snapshot -> safety gate -> deterministic decision engine -> message renderer -> simulated conversation`

The engine is pure and reproducible: a canonical input plus rule version yields a decision and trace. Separate provider adapters, reply interpretation, delivery, persistence, and analytics behind interfaces. This makes the prototype useful before credentials or personal data exist, and lets later integrations be evaluated independently.

Proposed domain objects: AthletePreferences, PlannedSession, MetricObservation (value/unit/source/observedAt), Snapshot, ContextReply, SafetySignal, Decision (action/adjustment/reasons/uncertainty/ruleVersion), MessageEvent, ConsentRecord. Use explicit timestamps and timezone. Default to a conservative recommendation when data are stale, sparse, contradictory, or safety signals appear; do not equate conservatism with automatic complete rest in every case. Any AI-written phrasing must be constrained by the engine output and safety policy; it must not invent readings or change the decision.

## 4. Stepwise implementation and acceptance gates

### Stage 0 — repository and contracts
Private repo, README, plan, safety policy, issue/milestone map, licensing decision, dependency and secret hygiene. Define schemas, example fixtures, rule table, and a test matrix. Gate: every action has an explicit trace and examples cover all four actions, missing data, conflicting data, and safety signals.

### Stage 1 — demonstrable vertical slice
Implement the responsive simulated phone and dashboard using local fictional fixtures. User can select scenario, modify planned session, enter a context reply, and see recommendation plus reason change. No SMS sent and no wearable access. Gate: seeded scenarios are deterministic; mobile/desktop rendering, keyboard navigation, and basic accessibility checks pass; all mock states are labeled.

### Stage 2 — decision quality and evaluation
Formalize the rule engine, validation, temporal freshness policy, thresholds/configuration, unit tests, property tests, regression fixtures, and human-readable decision trace. Test adversarial inputs, timezone boundaries, conflicting metrics, partial provider data, rapid replies, and rule version migration. Expert review by sports-science and clinical safety advisers before real-user health claims or messaging. Gate: agreed fixture suite and safety tests pass; no unsupported medical claims.

### Stage 3 — accounts, consent, and messaging pilot
Add account/auth, explicit opt-in, timezone-aware schedule, verified phone, consent record, send limits, STOP/HELP handling, quiet hours, retry/idempotency, delivery state, and basic support/incident process. Use a production SMS provider only after legal/carrier/privacy review. Gate: opt-out is honored promptly; no message without documented consent; integration tests validate duplicates and delivery failure.

### Stage 4 — wearable connectors
Start with one cloud OAuth provider after reviewing current access and terms; Oura and WHOOP are candidates, not promised integrations. Handle scoped authorization, refresh/revoke, backfill limits, webhook/polling, timestamp normalization, stale-data handling, and deletion. Apple Health access generally calls for an iOS/HealthKit companion and user-granted permissions; plan this as a separate native track, not a browser-only OAuth task. Gate: consent, deletion, provenance, provider outage, and data minimization tests pass per connector.

### Stage 5 — personalization and coaching depth
Individual baselines and training patterns, calendar/schedule connection, periodized goals, constraints, explainable preference learning, override feedback, and measured calibration. Do not claim injury prevention or health outcomes without evidence. Gate: monitored decision-quality metrics, drift checks, and opt-out controls.

### Stage 6 — optional community and scale
Opt-in groups, accountability, shared commitments, coach/club roles, privacy-preserving comparison, moderation, reporting/blocking, and age boundaries. Community must never expose wearable or symptom data by default. Add operational observability, experiments, billing only if appropriate, provider cost controls, and reliability targets. Gate: moderation and data-sharing controls are tested before launch.

## 5. Evaluation and operations

Track activation (a plan created), useful decision rate, reply comprehension, override rate and reason, opt-out, delivery success, data freshness, and safety-escalation correctness. Do not optimize engagement or training intensity at the expense of safety. Review mistakes through de-identified traces and user feedback, with a path to roll back rules. Define SLOs and alerts for missed/duplicate messages and connector failures before live delivery.

## 6. Key decisions and unresolved questions

- First provider depends on current API access, commercial terms, and actual user demand; verify before implementation.
- Decide precise freshness thresholds and training heuristics with domain review, rather than treating a wearable's proprietary readiness score as ground truth.
- Determine jurisdiction, legal basis, retention schedule, and SMS compliance with counsel before production.
- Decide whether any generative model is needed for reply parsing or copy. The decision itself remains deterministic; ambiguous replies need confirmation.
- Conduct real-user research on timing, tone, usefulness, and whether a single daily SMS is welcome.
- Validate willingness to pay and channel economics before billing or broad acquisition.

## 7. Definition of done for the initial demo

A visitor can complete the entire planned-session to morning-message to reply to revised-decision loop without sign-in or real health data. Every scenario has an auditable, deterministic decision; missing/stale data and red flags are visible; limitations and non-clinical status are clear. The UI is deployed for review, while the repository remains private. Production readiness is explicitly **not** implied by a working demo.
