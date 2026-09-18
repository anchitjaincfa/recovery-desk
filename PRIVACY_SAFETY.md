# Privacy and safety policy for development

This document defines product requirements, not a legal opinion or a claim of regulatory compliance. Recovery Desk's prototype uses fictional data and sends no real SMS. Before collecting wearable, health-context, or phone data from real users, obtain jurisdiction-specific privacy, consumer-health-data, and messaging review.

## Safety boundary

Recovery Desk supports training choices for adults; it is not a medical device, diagnostic service, triage service, emergency service, or substitute for care. Copy must not say an athlete is "safe," "cleared," free of injury, or medically well. Recommendations are conditional on known inputs, and the athlete remains in control.

Symptoms such as chest pain, fainting, severe shortness of breath, sudden neurological symptoms, or other apparent emergencies bypass training optimization and direct the person to seek immediate local emergency help. Fever, significant illness, unusual pain, or injury concerns should trigger a conservative rest/seek-care message. Exact symptom and escalation wording needs qualified review before real-world use. No rule should recommend pushing through a red flag.

The engine must visibly distinguish low recovery, high load, missing data, stale data, contradictory data, and symptoms. It should give a comprehensible reason and avoid false precision. It may suggest rest or a lower-intensity alternative, but never imply that a score alone proves a diagnosis. User overrides are permitted and logged only with consent; the product should not shame users into exercising.

## Consent and communications

No production text without affirmative, recorded opt-in specifying the sender, expected frequency, purpose, and how to stop. Capture proof of consent and timestamp. Provide HELP and STOP instructions, honor STOP promptly across all message paths, and avoid re-enrollment without fresh consent. Respect quiet hours and the user's timezone. Minimize message content: lock-screen SMS can expose sensitive information. Offer neutral phrasing and an opt-out of sensitive details. Confirm phone ownership and design for number recycling. Messaging provider, carrier, and applicable law/policy requirements require verification before launch.

Replies may contain more sensitive data than solicited. Avoid asking for diagnoses or detailed medical histories by SMS. Do not promise SMS is secure. If automated interpretation is uncertain, ask a clarifying question or fall back conservatively; do not infer consent to new data uses from a reply.

## Data lifecycle

Collect only what is necessary for the daily decision. Prefer provider-scoped authorization and store normalized observations with source, unit, and timestamp. Encrypt in transit and at rest; protect tokens separately; use least-privilege access, audit access to sensitive data, and rotate credentials. Keep real health data out of logs, analytics payloads, support screenshots, prompts, and sample fixtures. Define a short retention schedule, deletion workflow (including provider tokens and backups), export path, and incident response before piloting. Revoke provider access when disconnected and avoid unnecessary historical backfill.

For a demo, use only hard-coded fictional profiles and local interaction state; no phone number or wearable account is required. Any future analytics should use aggregated/minimized data. Do not sell or share individual health data for advertising. Community sharing, if built, is opt-in, granular, and off by default; a training commitment should not reveal symptom or wearable readings.

## Security and reliability gates

- Threat-model account takeover, token leakage, webhook spoofing, message misdelivery, prompt injection via replies, and unauthorized community disclosure.
- Validate webhook signatures, idempotency keys, and rate limits; handle repeated, delayed, and out-of-order events.
- Maintain a deterministic rule version and decision trace without exposing unnecessary personal data.
- Test disconnect, deletion, consent withdrawal, STOP/HELP, provider outage, stale-data fallback, and emergency-language paths.
- Human-review product claims, thresholds, and symptom handling before any real-user pilot.
- Establish support and incident ownership, escalation timelines, and a rollback/kill switch for outbound SMS.

## Release gates

**Prototype:** fictional data, visible simulation label, no live sends or medical claims.

**Limited pilot:** explicit opt-in, reviewed privacy notice and terms, provider/messaging permissions, qualified safety review, security tests, delivery/STOP tests, deletion path, monitoring, and incident response.

**General availability:** evidence from pilot evaluation, accessibility and reliability targets, ongoing safety review, provider policy compliance, and operational readiness.
