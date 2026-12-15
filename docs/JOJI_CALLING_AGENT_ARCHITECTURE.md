# JOJI KIDS ZONE — Calling Agent Architecture

## Locked product choices
- Project: JOJI KIDS ZONE
- Assistant: Priya
- Call direction: inbound + outbound
- Orchestration: Vapi
- Voice engine: ElevenLabs (Vapi voice provider `11labs`)
- Business contact: existing Jio business number is the preferred public number; do not replace it without owner approval.
- Business owner: Mr. Sanjeev Kumar Richhariya.

## Goal
Build a Hindi-first customer calling assistant for JOJI KIDS ZONE that can answer incoming store enquiries and place approved outbound follow-ups. The assistant must be transparent that it is an AI assistant, protect customer data, and avoid inventing stock, prices, offers, delivery promises, or opening-hour exceptions.

## Target architecture

```text
Customer mobile / existing Jio business number
                 |
        Indian PSTN / carrier
                 |
      Approved India telephony route
       (Exotel / SIP / carrier bridge)
                 |
        Vapi phone-number resource
                 |
        Vapi call orchestration
          /             \
  STT / LLM             ElevenLabs TTS
          \             /
             Priya
                 |
       Secure HTTPS webhook/API
                 |
       JOJI backend (Node/Express)
          |       |        |
       Supabase  Business  Consent /
       Auth+DB   knowledge  audit logs
                 |
       Admin dashboard / call history
```

## Core modules

### 1. Telephony adapter
- Own inbound and outbound call routing.
- Keep the existing Jio number as the customer-facing number if the carrier and approved telecom topology support it.
- Prefer a documented, India-compliant carrier/SIP integration.
- Do not assume a generic US-hosted Vapi SIP route is compliant for Indian PSTN traffic.
- Vapi's free US numbers are not suitable: they support inbound only and are US numbers.
- Phone-number resource, inbound assistant mapping, outbound caller ID and provider credentials must be verified before enabling real calls.

### 2. Vapi assistant
- Create one reusable assistant named Priya.
- Model: configurable server-side; keep model independent from voice engine.
- Voice: provider `11labs`, selected ElevenLabs voice ID, Hindi/Hinglish voice tested before launch.
- First message identifies Priya as JOJI KIDS ZONE's AI assistant.
- Add concise turn-taking, interruption, silence and call-duration settings.
- Do not expose private Vapi or ElevenLabs credentials to the browser.

### 3. JOJI business knowledge
Known details to configure:
- Store: JOJI KIDS ZONE, near Sanskar Hospital, AB Road, Dewas, Madhya Pradesh.
- Products: children's clothing and footwear, newborn to 14 years.
- Store timings: 10:30 AM–11:00 PM; reported as open every day.
- Payments: cash, UPI and card.
- Home delivery: Dewas.
- Instagram: JOJI_KIDS_ZONE.
- Owner: Mr. Sanjeev Kumar Richhariya.

Knowledge guardrails:
- Never claim an item is in stock unless current inventory confirms it.
- Never quote a price, discount, size availability or delivery ETA unless supplied by current approved data.
- If unsure, offer to arrange a human callback or ask the customer to contact the store.
- For newborn questions, explain general categories/essentials only; do not imply a specific item is available.

### 4. Inbound flow
1. Customer calls the published JOJI number.
2. Approved Indian carrier route sends the call to the configured Vapi number/assistant.
3. Priya greets in Hindi/Hinglish and asks how she can help.
4. Priya answers from approved store knowledge only.
5. For stock/price/order-specific questions, collect minimum details and create a callback request.
6. Webhook records call status, transcript, duration, summary and outcome.
7. Escalate to store staff when requested or confidence is low.

### 5. Outbound flow
1. Staff/admin creates a call request with customer number, purpose and approved script/context.
2. Backend validates authentication, customer contactability, consent, DND/opt-out status and allowed calling window.
3. Backend creates the call through Vapi using the assigned JOJI assistant and approved caller ID.
4. Priya identifies the business and AI nature of the call; asks whether it is a convenient time.
5. Respect refusal immediately; mark opt-out and prevent future promotional calls.
6. Webhook persists final outcome and any callback request.

### 6. Backend API boundaries
Suggested endpoints:
- `POST /api/v1/joji/agents/publish`
- `POST /api/v1/joji/calls` (authenticated; consent and policy checks)
- `POST /api/v1/joji/webhooks/vapi` (credential-authenticated)
- `GET /api/v1/joji/calls` (tenant-scoped)
- `GET /api/v1/joji/calls/:id` (tenant-scoped)
- `POST /api/v1/joji/contacts/:id/opt-out`

All secrets stay on the API host. Webhooks require Vapi Custom Credentials or an equivalent supported authentication mechanism. Make webhook writes idempotent using provider event/call IDs.

### 7. Supabase data
Reuse existing tenant, membership, agents, contacts, calls and knowledge tables where their current schema supports it. Before adding columns/tables, inspect actual live schema and write a migration proposal. Do not apply migrations or mutate production data without explicit approval.

Required call metadata (existing columns or migration proposal):
- provider = vapi
- provider_call_id
- direction = inbound | outbound
- contact_id / tenant_id
- consent snapshot and call purpose
- status, started_at, ended_at, duration_seconds
- transcript, summary, recording URL (only if recording is enabled and disclosed)
- webhook event ID / idempotency key
- outcome and opt-out flag

### 8. Security, privacy and operational controls
- Keep Vapi private key and ElevenLabs API key server-side only.
- Authenticate all admin endpoints with Supabase user token and active membership.
- Validate webhook credential before processing payload.
- Enforce consent and opt-out checks server-side; never rely on frontend-only checks.
- Minimize stored personal data; restrict call recordings and retention.
- Tell callers when the call is recorded if recording is enabled and obtain required permissions.
- Add rate limits, per-day call caps, retry policy and human escalation.
- Keep test calls separate from real customer calls.

## India telephony/compliance gate — do not bypass
Vapi's documentation says free Vapi numbers are US numbers and outbound calls require an imported/provider number. Vapi's Plivo guide explicitly says Indian phone numbers cannot be used with Plivo on Vapi due to TRAI requirements that SIP termination occur on an Indian server. Exotel's Vapi integration community guidance also flags India telecom routing requirements and recommends an India-hosted/self-hosted Vapi deployment for its SIP path. Therefore:
- Do not connect the existing Jio number to a US-hosted SIP endpoint until Exotel/Jio/Vapi confirm the exact routing and compliance in writing.
- Confirm whether an India-hosted Vapi deployment is available and supported for this account, or obtain an approved India-based telephony/voice-AI architecture.
- Exotel SIP trunking is a possible Indian carrier bridge, but availability, KYC, caller-ID ownership, number porting/forwarding, and Vapi deployment location must be verified with Exotel before configuration.
- Keep the existing Jio number unchanged until a complete inbound and outbound test passes.

## Delivery milestones
1. **Architecture and repo baseline** — document scope, preserve current UI and Supabase.
2. **Priya voice configuration** — select ElevenLabs voice ID and test Hindi/Hinglish pronunciation.
3. **Business knowledge and prompt** — encode JOJI facts and no-invented-stock/price rules.
4. **Backend provider hardening** — provider adapter, server-side secrets, consent gates, inbound/outbound request validation.
5. **Webhook and persistence** — authenticated Vapi events, idempotency, call outcomes and transcripts.
6. **Telephony bridge** — carrier-approved inbound/outbound route for Indian number; verify caller ID.
7. **Staging QA** — inbound, outbound, no-answer, busy, opt-out, human handoff, webhook retry and failure tests.
8. **Production release** — only after compliance, dependency, database migration and real-call gates are approved.

## Current repository status
The existing repository is `drnarayanbamania-del/multivoice-agent-ai`, branch `rebuild/backend-v1`, PR #4 draft. It already contains an initial Vapi assistant/outbound adapter, but that adapter is not yet JOJI-complete: it currently supports outbound only, has no authenticated webhook persistence, and does not inject dynamic JOJI knowledge. Do not describe it as a production-ready calling agent.
