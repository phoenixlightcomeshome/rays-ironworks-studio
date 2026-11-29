# Ironworks Gallery Update — Beverly Hills Work in Progress, Nov 29, 2026

Ray's word: replace the single on-the-job welding photo in the Beverly Hills
railing card with the best of the 8 new job photos he sent, and add a
work-in-progress statement under the section.

Worked locally only. NOT published or deployed — the live site still serves
the Nov 22 empty-start version; this joins the Nov 28 upgrade as unpublished
work awaiting Ray's word.

## Photos

- All 8 originals saved home, untouched:
  `~/workspace/ironworks-photos/beverly-hills-wip-20261129/` (8 files).
- The 4 picks copied into the app as `public/images/beverly-hills-wip-*.jpg`.
- The other 4 (miter-corner wide, string-line top rail, angled deck corner,
  deck corner + scaffold) are in the same home archive and can be swapped in.

## Picks (in card order)

1. **Polishing the top rail** (`beverly-hills-wip-polishing-rail.jpg`) —
   hand sanding the top rail smooth. The craft in action.
2. **The run along the deck** (`beverly-hills-wip-deck-run.jpg`) — posts set
   on the base rail along the hillside deck, top rail going in. The scale.
3. **Mitered corner** (`beverly-hills-wip-corner-joint.jpg`) — the corner
   joint, clamped and fitted. The detail.
4. **Ray on site** (`beverly-hills-wip-ray-on-site.jpg`) — Ray at the railing,
   hillside behind. The man behind it. (The second person in the photo is
   not named anywhere — Ray hasn't said who he is.)

The card now holds 6 figures: the two originals (Full-length shot, Deck
angle) plus these 4. The old welding photo (`on-the-job.jpg`) is out of the
gallery card but the file stays — it is still used in AboutSection.

## Work-in-progress statement

Added under the Beverly Hills card, amber "Work in progress" lead:

> Work in progress — the Beverly Hills hillside railing is still being
> installed. These photos show the job as it stands: the rail taking shape
> on the deck, the corners fitted by hand, and the man behind it.

## Verification (at home, Nov 29)

- `bun x tsc --noEmit` — clean, exit 0.
- `bun x vite build` — succeeds; bundle contains `beverly-hills-wip` and
  `Work in progress`.
- Served `dist/` and screenshot-checked in a headless browser: all 4 new
  photos render in the card, the WIP statement shows in amber under the
  card, lightbox wiring mirrors the existing figures exactly.
- Screenshots: `preview-shots/08-gallery-beverly-wip-top.png`,
  `preview-shots/09-gallery-beverly-wip-bottom.png`.
