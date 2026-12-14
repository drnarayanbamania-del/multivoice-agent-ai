# Business Knowledge — Alpha 4

## Purpose
Store workspace-approved business facts so the local mock call simulator can demonstrate business-specific answers instead of generic placeholder replies.

## UI
Open **Business Knowledge** in the left navigation. Edit the business name, category, owner, address, products, age range, opening hours, closed days, delivery coverage, payment methods, and fallback/callback policy. Select **Save business knowledge** before running another mock call.

## API
- `GET /api/v1/knowledge` returns the current workspace's knowledge record.
- `PUT /api/v1/knowledge` validates and saves the current workspace's record. Only owners and admins can update it.
- Records are scoped by `tenantId` in the local JSON store.

## Mock call behavior
The simulator uses the saved knowledge to construct a fixed sample conversation about children's clothing/footwear, delivery coverage, hours and payment methods. It explicitly avoids claiming that a particular size or item is in stock and does not invent prices. The result remains a simulation and never contacts a telephone network.

## Persistence and migration
Knowledge is stored in `apps/api/data/db.json` under the `knowledge` collection. On API startup, older local databases are migrated by adding a seeded JOJI KIDS ZONE knowledge record if the collection is absent. Existing records in other collections are retained.

## Known limitations
- Local JSON persistence only; no Firestore repository yet.
- Fixed demonstration transcript, not an LLM or live conversational model.
- No live telephony, TTS, STT, call recording, or customer outreach.
- Verify and update business facts in the UI before using the app for a real business workflow.
