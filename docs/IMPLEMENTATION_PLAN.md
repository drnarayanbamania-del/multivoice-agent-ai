# Implementation plan

1. **Alpha foundation (this ZIP):** dashboard, Express API, mock provider, local JSON persistence.
2. Firebase Emulator + Firebase Auth, tenant membership and Firestore repositories.
3. Agent Builder: prompt editor, business profile, FAQ/knowledge ingestion, test harness.
4. Provider integrations: Vapi and ElevenLabs behind adapter contracts; secure credentials; webhook verification.
5. Indian telephony: approved provider, inbound/outbound number provisioning, consent and opt-out workflows.
6. CRM, n8n, notifications, usage metering and audit logs.
7. Billing, super-admin, load/security tests and production deployment.

Acceptance for next milestone: cross-tenant access tests must fail closed; webhook duplicates must not create duplicate calls; provider outage must not corrupt call state.
