# JOJI Calling Agent — Build Guide Adaptation

## Source of truth
Implementation follows the supplied Haus of Intelligence build guide:
https://hoi-ws-build-guide-complete.netlify.app/

The relevant source is **Build 2: Vapi + n8n voice front desk**, organized into:
- Part A: Google Sheets data store
- Part B: n8n backend (webhook and workflow)
- Part C: Vapi assistant (ears, brain, voice, tools)
- Part D: Live Desk dashboard (optional display layer)
- Live Wiring: separate/locked extension in the source guide

## User-selected configuration
- Project/business: JOJI KIDS ZONE
- Call direction: inbound + outbound
- Voice engine: ElevenLabs through Vapi voice provider
- Assistant name: Priya
- Existing customer-facing number: Jio mobile number (must be preserved unless user explicitly approves a change)
- Business location: near Sanskar Hospital, AB Road, Dewas, Madhya Pradesh
- Business: children's clothes and footwear, newborn to 14 years
- Store hours: 10:30 AM–11:00 PM daily
- Payments: cash, UPI, card
- Home delivery: Dewas
- Instagram: JOJI_KIDS_ZONE

## Source guide elements to preserve
### Part A — Google Sheets
Create a JOJI enquiry/callback sheet instead of a cafe table-booking sheet. Do not copy cafe table fields or sample Brew Theory business facts.
Suggested columns:
Request ID, Created At, Customer Name, Phone, Preferred Language, Direction, Enquiry Type, Product/Age/Size Details, Customer Message, Preferred Callback Time, Consent Status, Call Status, Outcome, Staff Owner, Follow-up Status, Notes.

### Part B — n8n backend
Use an n8n workflow with a POST Webhook as the entry point, Google Sheets lookup/append/update nodes, and a response node. Connect Google credentials and use a production webhook URL only after testing.
Create JOJI-specific actions:
- `check_store_info`: return approved store details and opening hours.
- `create_callback_request`: record customer name, phone, enquiry and callback preference.
- `record_product_enquiry`: record category, child age range, size/colour preference and question; do not claim live stock.
- `notify_store_owner`: notify the store owner/staff about a callback or unresolved enquiry.
- `end_call`: Vapi built-in hang-up tool.

### Part C — Vapi assistant
Create a blank assistant named `Priya · JOJI KIDS ZONE`.
- First message mode: Assistant speaks first.
- First message: "Namaste, JOJI KIDS ZONE mein Priya bol rahi hoon. Bataiye, main aapki kya madad kar sakti hoon?"
- Model selection is independent of voice. The source guide uses OpenAI GPT-4.1 Mini, temperature 0.7, max tokens 300; keep configurable and verify availability in the account.
- Voice card: Provider ElevenLabs; model `eleven_flash_v2_5`; search Indian voices, preview and select one; initial suggested settings Stability 0.4, Similarity 0.8, Style 0.3, Speaker boost on; test Hindi/Hinglish pronunciation before lock-in.
- Transcriber: Deepgram Nova 3; source guide specifies English (India), intelligent turn taking on, background denoising on. For JOJI, test Hindi/Hinglish and configure the language setting to the supported Hindi/multilingual mode if needed; do not assume English (India) is sufficient for Hindi.
- Add the tools using exact function names and JOJI n8n production webhook URL.
- Advanced timing from guide: start wait 0.4 sec, LiveKit smart endpointing, normal wait function; stop speaking plan 2 words, 0.3 voice seconds, 1 second backoff; silence timeout 30 sec; max call duration 420 sec; idle message "Are you still there?" max 2.

## JOJI assistant behavior
Priya is a transparent AI front-desk assistant. She must:
- Match customer's language: Hindi, Hinglish or English.
- Identify herself as JOJI's AI assistant if asked.
- Answer only using approved business facts.
- Ask one question at a time.
- Collect only the details needed for the enquiry/callback.
- Never invent product availability, price, discount, delivery ETA or order status.
- Escalate stock/price/order-specific questions to store staff.
- Respect opt-out/refusal immediately.
- Never claim a callback, order or action is confirmed until n8n returns success.
- Avoid collecting children's names or sensitive child details unless strictly necessary; prefer age band and product/size details.

## Call direction requirements
### Inbound
The source guide describes Vapi assistant setup and Talk testing but does not fully specify an Indian PSTN number connection. A real inbound Jio call requires an approved Indian telecom routing method and a Vapi-supported number/SIP arrangement. Do not change Jio call forwarding or port the number during setup.

### Outbound
The source guide's primary workflow is tool-driven booking, not a complete outbound campaign system. For JOJI outbound, implement an authenticated backend endpoint and a separate Vapi outbound call action. Only call customers who have consented to receive that specific type of call, observe applicable Indian calling/DND requirements, and support opt-out. Do not bulk-dial or test against real customers.

## Part D — Live Desk
Optional after the call and backend flows work. Adapt the cafe floor/booking UI to a JOJI call desk:
- current call and transcript
- customer and enquiry details
- call direction/status
- callback queue
- owner alert
- recent enquiries
The source guide marks live wiring as a separate locked extension; do not claim real-time dashboard wiring unless implemented and tested.

## Security and release gates
- Vapi private key and ElevenLabs API credentials remain server-side.
- Vapi public key may be used only in a browser-based Talk/Live Desk client as the source guide specifies.
- Protect n8n webhook endpoints; do not expose unrestricted production webhook URLs.
- Validate consent and opt-out server-side before outbound calls.
- Test in Vapi dashboard first; no real Jio call until routing is verified.
- No live Supabase migration, production deployment, PR merge, number porting, or forwarding change without explicit approval.

## Implementation sequence
1. Adapt the source guide's data sheet and n8n webhook to JOJI enquiry/callback workflows.
2. Configure Vapi assistant Priya with ElevenLabs voice and suitable Hindi/Hinglish transcription.
3. Add and test JOJI function tools against the n8n webhook.
4. Test assistant with Vapi Talk before telephony.
5. Implement outbound calling with consent enforcement and a controlled test number.
6. Verify compliant inbound routing for the existing Jio number.
7. Build optional JOJI Live Desk and wire real events after core calls work.
8. Staging QA, dependency review, security review and owner approval before production.

## Known source-guide limitations
The supplied guide is written for Brew Theory, a cafe, and its sample workflow books tables, writes to a Google Sheet, sends Gmail confirmation, creates Google Calendar events, alerts the owner and sends reminders. Its Vapi setup uses a demo Talk call and does not, by itself, establish inbound/outbound PSTN routing for an Indian Jio number. JOJI requires enquiry/callback workflows, not cafe reservation logic.
