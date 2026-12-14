# Architecture

The MVP is a modular monolith: React/Vite frontend -> Express API -> domain modules -> voice provider interface -> local JSON development repository. The mock provider is the only enabled provider.

Production target: React frontend, Node/Express API, Firebase Auth, Firestore, provider adapters (Vapi/ElevenLabs), an approved Indian telephony provider, asynchronous webhook processing, and n8n integrations. Keep provider keys server-side. Every tenant-owned record must be scoped and authorized on the backend.

## Trust boundaries
- Browser is untrusted; it never receives provider secrets.
- API validates every request and resolves tenant membership server-side.
- Webhooks require provider signature verification and idempotency before processing.
- The local JSON repository is development-only and is not safe for multi-user production.
