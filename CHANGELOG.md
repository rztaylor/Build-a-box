# Changelog

Notable changes to Build-a-box. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
No version has been released yet, so everything is listed under Unreleased.

## Unreleased

### Added

- A README, this changelog, a decision log, a release policy and project facts for contributors.
- The MIT licence.
- A start screen in the box maker with eight ready-made boxes to begin from, and a button to carry on with your last box.
- Designs can be saved by name in the browser or to a file, and opened again. Pictures are not saved with them yet.
- A list of parts under the preview, in every section. Choose everything together, taken apart, or one part lying as it prints, with its size, weight and download.
- Enter the size of your printer's bed under Print and download, and any part too big for it is marked in the list of parts, with how much it is over. A part that fits only when turned, even at an angle, says how far to turn it. The size is remembered for every box.
- Shallow boxes and trays, down to 12 mm high, with or without a sliding lid. A wall style or lid that the box is too small for is greyed out and says what size it needs.
- A check for contributors, `node scripts/check.mjs`, that builds sample boxes and confirms every part is a closed solid.

### Changed

- The box maker's page is rebuilt around a list of sections, the settings of the one you choose, and a preview that is always in view. Settings show only when they apply.
- When a box can't be made, the reason appears beside the setting that caused it.
- "Reset all settings" is replaced by picking a ready-made box. Filaments are kept, and have their own button to go back to the original ones.
- Your last box still opens, and boxes with the same settings download exactly the same parts as before.

### Removed

- The faceplate gallery page and the script that rendered its previews. Its designs remain as sample pictures for the box maker.
