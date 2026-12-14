# Narayan AI Voice Calling Agent

Alpha 4 — JOJI Kids Zone business knowledge package.

The complete source bundle is stored in `releases/` as a versioned ZIP archive. Extract it to run locally. See the archive's README for setup instructions.

**Current mode:** Local development with mock voice provider. No real phone calls are placed by this package.

## Release
- `releases/Narayan-AI-Voice-Calling-Agent-v0.1.0-alpha.4-JOJI-KNOWLEDGE.zip`

## Security
Do not commit `.env` files, Firebase service-account keys, credentials, `node_modules`, or local database data. Use `.env.example` as a template.

## Continuous integration

GitHub Actions runs on pushes and pull requests targeting `main`, and can also be started manually from the Actions tab.

Workflow: [Alpha 4 CI](.github/workflows/alpha4-ci.yml)

The workflow:
1. Verifies the release ZIP archive.
2. Extracts the application source into a temporary CI directory.
3. Installs dependencies using Node.js 20.
4. Runs API tests and JavaScript syntax checks.
5. Builds the Vite frontend.
6. Uploads the frontend `dist` folder as a 14-day workflow artifact.

No production secrets are required for these checks. This pipeline validates the local/mock MVP; it does not deploy the application or enable real phone calls.

**CI status:** Workflow committed; first GitHub Actions run is pending verification.
