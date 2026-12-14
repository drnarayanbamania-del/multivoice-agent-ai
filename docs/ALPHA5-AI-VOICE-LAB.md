# Alpha 5 — AI Voice Lab

## What changed
Alpha 5 adds a conversational AI surface alongside the existing mock call simulator. The new `AI Voice Lab` uses the selected workspace agent's system instructions and the workspace's saved business knowledge to answer customer messages.

## Configuration
Set these variables in the API server's root `.env` file:

- `OPENAI_API_KEY` — required; keep secret and never expose it to Vite/browser variables.
- `OPENAI_BASE_URL` — optional; defaults to `https://api.openai.com/v1`.
- `OPENAI_MODEL` — optional; defaults to `gpt-4o-mini`.

Restart the API after changing `.env`. The provider uses the OpenAI-compatible `/chat/completions` endpoint.

## Voice input/output
The UI uses the browser's Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`) for microphone transcription where supported, and `speechSynthesis` for spoken playback. Browser support, microphone permission, language availability and voice quality vary by device/browser. Text input always remains available.

## Safety and data boundaries
- The LLM key is read only by the API server.
- The API uses the existing Firebase/local identity middleware and scopes the selected agent and business knowledge to the active tenant.
- Only the last 12 messages are sent to the API; the endpoint validates role and message size.
- The model is instructed not to invent stock, sizes, prices, delivery promises or business facts.
- Conversation turns in the Voice Lab are held in browser memory and are not added to call history.
- Provider requests send conversation text and business knowledge to the configured model provider. Do not enter sensitive customer data unless your provider/data terms permit it.

## Not included
This feature does not create or receive telephone calls. The existing Calls page remains a mock simulator. No carrier, Vapi, ElevenLabs, Exotel or Jio telephony integration is enabled. Production use still requires secure persistent storage, stronger rate limiting, provider/webhook security, consent/opt-out workflows, and legal/compliance review.
