# Planning facts

## Board

- Work is tracked on the Flashheart board: project `build-a-box`, key `BAB`.
- Features, bugs, ideas and follow-ups are tickets. Do not add roadmap, backlog or task-list files.
- A machine without the board (another checkout, CI) skips the board steps and names the ticket id in the pull request.

## Workstreams

The plan agreed on 2026-12-26 is on the board as six workstreams. Order comes from each ticket's dependencies.

| Workstream | What it delivers |
|---|---|
| `new-page-layout` | The maker's page redesigned to start with size and reveal the rest. Every feature ticket waits for it |
| `small-additions-to-existing-parts` | Lid pull, base recesses, text faceplate |
| `layout-of-the-inside` | Uneven sections, sizing by section, finger cutouts, push-up hole, starting from an item |
| `loose-parts-for-the-inside` | Removable dividers, lifting floor, lift-out tray |
| `lid-decoration` | Patterns and pictures on the lid |
| `rounded-corners-and-softer-edges` | Bevelled edges and rounded outside corners |

The automatic part check (BAB-2, `scripts/check.mjs`) is outside the workstreams; geometry tickets wait for it and add their samples to it.

## Implementation plans

- Location: `docs/dev/plans/<ticket-id>-short-kebab-title.md`.
- Needed when a ticket changes the mesh engine, adds a printed part or a new join, or restructures a page.
- Link the plan from a ticket note. Acceptance criteria and status stay on the ticket.
- Delete the plan when the ticket is done and its lasting decisions are in the decision log.

## Decisions and direction

- Decision log: `docs/dev/decisions.md`.
- Direction: the Direction section of `.agents/facts/product.md`.

## Ticket conventions

- A ticket that adds or changes a printed part says how the part was checked: closed solid, and printable without supports.
- A ticket that changes a join includes the fit test.
