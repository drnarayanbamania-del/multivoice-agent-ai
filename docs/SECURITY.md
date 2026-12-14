# Security status

This alpha is local-only and intentionally has no login or real telephony. JSON storage and demo tenant scoping are not production-grade isolation. Before internet exposure: implement Firebase Auth token verification, server-side membership/role checks on every route, strict Firestore rules, rate limits, request validation, secrets encryption/secret manager, webhook signature verification, idempotency, audit logs, backup/retention, deletion workflows, and security tests.

For India, implement documented consent/purpose, opt-out and do-not-call controls and confirm applicable TRAI/TCCCPR/DLT and provider requirements before commercial outbound calling.
