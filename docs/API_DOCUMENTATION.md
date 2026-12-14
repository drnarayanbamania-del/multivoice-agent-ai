# API v1

Base URL: `http://localhost:3000/api/v1`

- `GET /health` service health (also `/health` outside v1)
- `GET /dashboard` overview metrics
- `GET /agents` list agents
- `POST /agents` create agent
- `PATCH /agents/:id` update agent
- `POST /agents/:id/publish` publish agent
- `POST /agents/:id/test` simulated test call
- `GET /calls` call history
- `GET /calls/:id` call detail
- `POST /calls` simulate call (mock provider only)
- `GET /contacts` contacts
- `POST /contacts` create contact

Current local MVP endpoints have no authentication. They bind to localhost for development only. Do not deploy as-is.
