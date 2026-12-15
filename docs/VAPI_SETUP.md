# Vapi provider setup

## Current implementation boundary
The API now has a Vapi REST adapter for creating an assistant and initiating outbound calls. The adapter requires a private server-side Vapi API key, an active Vapi phone number ID, and a supported voice ID. It does not expose the private API key to the browser.

## Server environment
Add these variables to the API server environment only:
- `VAPI_API_KEY`: private Vapi API key
- `VAPI_PHONE_NUMBER_ID`: active Vapi phone number ID used for outbound calls
- `VAPI_VOICE_PROVIDER`: voice provider name, default `11labs`
- `VAPI_VOICE_ID`: voice ID supported by that provider
- `VAPI_MODEL`: optional model, default `gpt-4o-mini`
- `VAPI_SERVER_URL`: optional public HTTPS server URL for Vapi events

Never put `VAPI_API_KEY` in `VITE_*` variables, browser code, GitHub source, or a committed .env file.

## Dashboard setup
1. Create a Vapi account and copy a private API key from its dashboard.
2. Provision or import a phone number and copy its Vapi phone-number ID.
3. Select a voice provider and voice ID supported by that provider.
4. Set the server environment variables above on the API host and restart the API.

## Important database gate
The inspected live schema currently constrains `agents.provider` to `mock` only. The migration in `supabase/migrations/20261215000100_allow_vapi_provider.sql` widens that check to `mock` and `vapi`. It is a proposal only and has NOT been applied to the live database. Apply only after staging validation and explicit owner approval.

## Safety and remaining work
- Existing outbound call logic permits `test_only` contacts for mock tests. Real Vapi calls must be limited to contacts with `consentStatus='consented'`.
- Real-call status, transcript, duration, and end-of-call reporting need webhook persistence and signature/credential verification before production.
- No real call should be made as part of CI.
- The current Vapi adapter only initiates outbound calls. Inbound number routing and webhook-driven updates are a later milestone.
