# ADR 001 — Browser-native composition and relational evidence

Accepted 2026-12-29.

Use the pinned reference browser runtime for agent orchestration. PostgreSQL is the durable control plane, with immutable version and verification records. Fastify coordinates deterministic fixture evaluation and stores only typed synthetic evidence. A separate worker runs actual peer composition in a browser. Keep fixture policy and live policy separate, and retain partial browser observations as diagnostics until full live coverage can be demonstrated. No Redis, message broker or separate inference proxy is required.
