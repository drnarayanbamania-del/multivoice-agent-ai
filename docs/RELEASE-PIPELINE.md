# Release and Build Pipeline

This repository maintains the downloadable Narayan AI Voice Calling Agent packages and validates each published release.

## Current scope

- The Alpha 4 CI workflow checks the source ZIP stored in `releases/`, installs dependencies, runs the package's check script, builds the frontend, and saves the web build as a GitHub Actions artifact.
- The Release Validation workflow runs when a GitHub Release is published, or manually for an existing tag.
- Release validation downloads ZIP assets attached to that GitHub Release, checks ZIP integrity, generates SHA-256 checksums, attaches a checksum report to the release, and stores a 90-day Actions artifact.

## Workflows

| Workflow | Trigger | Purpose |
| --- | --- | --- |
| [Alpha 4 CI](../.github/workflows/alpha4-ci.yml) | Push/PR to main; manual | Validate the checked-in Alpha 4 package and build frontend |
| [Release Validation](../.github/workflows/release-validation.yml) | Published release; manual | Validate downloadable release ZIPs and publish SHA-256 checksum |

## Publishing a new release

1. Update the application package and its setup/readme notes.
2. Run the Alpha 4 CI checks (or replace that workflow with a version-aware CI workflow when the package layout changes).
3. Add the final ZIP to the GitHub Release as a binary asset. A link pasted into release notes is not an asset.
4. Publish the GitHub Release.
5. Open Actions and confirm **Release Validation** succeeds.
6. Confirm the release page contains the ZIP and the generated `RELEASE-CHECKSUMS.txt` asset.
7. Test the public download URL.

## Manual validation

1. Open **Actions → Release Validation**.
2. Choose **Run workflow**.
3. Enter the exact existing release tag, such as `0.01`.
4. Start the workflow and inspect its result.

## Important limitations

- The current application package uses a mock voice provider. Successful CI or release validation does not mean real phone calls are enabled.
- The current CI builds the frontend from the Alpha 4 ZIP stored in the repository. It is not yet a fully version-agnostic source build.
- This pipeline validates and packages release assets; it does not deploy a live production service.
- Never commit `.env` files, Firebase service-account keys, API keys, passwords, or other secrets.
