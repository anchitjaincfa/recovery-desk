# Backend architecture (future pilot, not deployed)

The demo is fictional and local. No database, auth, SMS, or wearable account is connected. This specification and schema are not production authorization.

Ingestion: verify provider webhook signature on exact raw bytes; enforce size limits; map provider account to a currently consenting athlete; validate metric allowlist, units, ranges and timestamps; retain source and received times; mark suspicious/stale data; insert idempotently on provider + event ID + metric. Never log health readings, raw replies, tokens, phone numbers or webhook bodies. Use bounded retries/dead letters. Disconnect must revoke tokens and halt jobs.

Scheduler: use athlete IANA timezone and test DST. Reserve athlete + local date + decision version atomically. Before sending, recheck latest opt-in, STOP state, verified phone ownership, quiet hours, frequency cap and kill switch. Consent withdrawal wins over queued work. Neutral lock-screen text only. Verify inbound signature and process STOP before parsing any reply. Ambiguous reply requires confirmation. Append callback and suppression events.

Production gates: legal/carrier/privacy and qualified safety review, provider approval, token vault, encryption, least privilege, access audit, retention/deletion and backup expiry, export, incident runbook and concurrency tests. No phone number, OAuth token or raw SMS text belongs in decision ledgers.