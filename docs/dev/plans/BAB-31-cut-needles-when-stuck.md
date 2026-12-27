# BAB-31: Cut every outline without force

## What goes wrong

`fill` in `shared/engine/triangles.js` cuts off one ear after another. Now and then what is left has a needle: a corner whose two sides lie on one line, so the outline goes there and straight back. It has no area, so `isEar` refuses it. Points lie along it, so its neighbours are no ears either. Then every corner is refused, and the rest is filled by force.

Some needles have an area of exactly 0. Others are out by the rounding of their numbers, by about 1e-14 mm².

There is a second, rarer cause. Holes are joined to the outline by bridges. If a bridge runs exactly through a corner of the hole it starts from, along a diagonal line, rounding can hide that corner from the next bridge. That one then goes behind the corner and crosses the hole.

## What changes

1. `fill` cuts ears as it does now, in the same order.
2. Only once it finds none in a whole round does it also take needles, with an area below 1e-9 mm² either way. It goes on looking for ears first at each corner.
3. If anything had to be forced even so, `fill` does that outline once more, with 1e-9 mm² of slack when it looks for corners in the way of a bridge. What is still stuck then is filled by force and counted, as now.

An outline that never got stuck is not affected, so its triangles are the same to the byte. Taking needles from the start is not an option: it changes the order, and other shapes get stuck. Slack from the start would change about 1 in 5,000 faces that are right.

## How it is checked

- `scripts/check-stamps.mjs`: the ten corners that were left of a pattern of petals, with exact numbers and with rounded ones, and three holes with corners on one diagonal line.
- `scripts/check-samples.mjs`: the lid of the ticket.
- By hand, old engine against new: several thousand random lids and walls, every sample, and every gallery picture, compared by the byte and by time.
