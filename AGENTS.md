# Build-a-box contributor guidance

Build-a-box is a set of static browser pages for designing 3D-printable boxes: a box maker and an image-to-faceplate converter, with a set of faceplate designs to use as sample pictures.
Read the relevant `.agents/facts/*.md` before changing product behaviour, geometry, page structure, validation, release or git policy.

- Nothing leaves the computer. The maker and the converter make no network requests: no uploads, analytics, web fonts or hosted libraries.
- No build step and no runtime dependencies. Pages load plain script files; do not add a bundler, framework or package without a recorded decision.
- Every part has one height at each point, as seen from its printing position. That is what lets it print without supports. Do not add geometry that needs an overhang or a sideways hole.
- Every part must be a closed solid. The mesh builder reports open edges and forced fills; both must be zero for anything offered for download.
- `makeEngine`, `makePatterns`, `makeBoxParts` and the pieces in `shared/engine/` and `maker/geometry/` are copied into a Web Worker as text. Each must stay self-contained: everything it uses is defined inside it or passed in.
- Each file has one job, which its opening comment names. Add a new piece rather than a second job. See "Files made of pieces" in `.agents/facts/architecture.md`.
- Parts that slide or click together depend on the gap setting. A change to a join also changes the fit test.
- Faceplate colour comes from height only, and filament changes land between whole layers.
- Keep the plain, direct wording of the pages, British spelling, and their keyboard and screen-reader support.
- The repository is public. Commit no personal details, secrets or private paths.
- Work is tracked on the Flashheart board (project `build-a-box`, key `BAB`). See `.agents/facts/planning.md`.
- Use feature branches (`feature/<short-description>`) and pull requests; never commit directly to `main`.
- Update facts, the decision log and the changelog in the same change that alters what they describe.
- Before handing off a change, run the checks in `.agents/facts/testing.md`.
