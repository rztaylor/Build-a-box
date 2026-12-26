# Release facts

## State

- Maturity: a personal project, before any release. No versions, tags or published site.
- Hosting: none. The pages are opened straight from the folder in a browser, or from a local server.
- Possible later: publishing to Cloudflare Pages. Nothing is set up for it, and the pages must keep working when opened from disk.
- Licence: MIT, in `LICENSE`.
- CI: none.
- Artifacts: none. The pages are served as they are in the repository.

## Changelog and notes

- Changelog: `CHANGELOG.md`, Keep a Changelog categories, entries under Unreleased.
- Entries are curated for someone using the tools. Do not paste commit subjects.
- Release policy: `docs/dev/ops/release-governance.md`.

## Validation

- Default and release validation are the checks in `testing.md`.
- A skipped check is named in the pull request with the reason.

## Unknowns

- Decision needed: versioning and tag format, once there is something to release.
- Decision needed: when publishing is set up, how a release reaches Cloudflare Pages and who may trigger it.
