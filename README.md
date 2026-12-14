# Narayan AI Voice Calling Agent

Alpha 4 — JOJI Kids Zone business knowledge package.

The complete source bundle is stored in `releases/` as a versioned ZIP archive. Extract it to run locally. See the archive's README for setup instructions.

**Current mode:** Local development with a mock voice provider. No real phone calls are placed by this package.

## Release

- [Alpha 4 package](releases/Narayan-AI-Voice-Calling-Agent-v0.1.0-alpha.4-JOJI-KNOWLEDGE.zip)
- [GitHub Release 0.01](https://github.com/drnarayanbamania-del/multivoice-agent-ai/releases/tag/0.01)

## Continuous integration and release validation

GitHub Actions includes two workflows:

1. **Alpha 4 CI** — runs on pushes and pull requests to `main`, and can be started manually. It verifies the checked-in ZIP, installs dependencies with Node.js 20, runs API tests and syntax checks, builds the Vite frontend, and saves the frontend build as a 14-day Actions artifact.
2. **Release Validation** — runs whenever a GitHub Release is published, or manually for an existing tag. It downloads ZIP assets attached to the release, verifies archive integrity, generates a SHA-256 checksum report, attaches that report to the release, and saves a 90-day validation artifact.

See [Release and Build Pipeline](docs/RELEASE-PIPELINE.md) for the publishing checklist and manual validation steps.

## Security

Do not commit `.env` files, Firebase service-account keys, credentials, `node_modules`, or local database data. Use `.env.example` as a template.

## Scope and limitations

The current package is a local/mock MVP. CI success confirms the checks and build defined in the workflow; it does not certify production readiness, enable real phone calls, or deploy a live service. Real telephony and production security/persistence require separate implementation and testing.
