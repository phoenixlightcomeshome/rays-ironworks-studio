# Ironworks App Upgrade — Run Note, Nov 28, 2026

Ray's word: fill the missing Beverly Hills railing picture, and upgrade the
Design Studio to the AeroForge style (two-row nav, extra buttons, 3D
capability, drawing tools, drafting tools, technical drawing support).
Worked locally only. NOT published or deployed — the live site updates only
on Ray's word.

## Files changed

- `src/components/GallerySection.tsx` — Part 1 (Angle 3 photo).
- `src/components/DesignStudio3D.tsx` — Part 2 (two-row shell, Drawings tab,
  Zoom/Reset view controls).
- `src/three/IronworksScene.ts` — new public `resetView()` and `zoomBy()`
  methods backing the new 3D view buttons.
- `IRONWORKS-UPGRADE-20261128.md` — this note.

No changes to `src/App.tsx` (the home-page drawings wiring was already there)
or `src/components/TechnicalDrawings.tsx` (reused as-is).

## Part 1 — Angle 3 photo

- **Chosen: `public/images/on-the-job.jpg`** — Ray welding a black steel
  railing on site (black steel, top rail, posts, horizontal bars), the
  closest visual match to the Beverly Hills black steel slat look. It was
  used only in AboutSection, not in the gallery grid, so it adds a genuinely
  new angle. No photo was invented or generated — existing portfolio image only.
- **Rejected:** sunburst-fence.jpg (diagonal sunburst pattern, already in the
  gallery as Wells Fence); skyline-patio.jpg (patio cover, wire railings);
  venice-storefront.jpg (Wabi on Rose, no clear railing);
  wingfield-gates-installed.jpg / wingfield-gates-fabrication.jpg (gates, not
  railings).
- **Wiring:** third `<figure>` matching the other two exactly (ResilientImage,
  lightbox onClick, figcaption). The "coming soon" placeholder is gone, and
  both "More angles of this railing are coming" lines are gone — no "coming"
  wording remains in GallerySection.
- **Exact caption wording:**
  - Lightbox caption: `Reference — On the job: Ray welding a black steel railing on site.`
  - Figcaption: `Reference — on the job — Ray welding a black steel railing on site.`
  - Image alt: `Ray welding a black steel railing on site`
  - It is labeled as a portfolio reference, never as Beverly Hills. The data
    file (`src/data/ironworksData.ts`, Beverly Hills House entry: black steel
    slat railings for a hillside house) is untouched and still consistent.

## Part 2 — Design Studio, AeroForge two-row style

Style reference read first: `~/workspace/shop-quote-tool/src/components/ShopQuoteApp.tsx`
(two-row shell, lines ~270–440) and the live AeroForge source. Adapted to the
Ironworks palette (copper `#c9883d` active, amber `#e8a317` accents, dark
`#101012`/`#141416` backgrounds) — same structure and behavior, not the blue.

**Row 1 — Top Menu Bar (new):** brand chip `RAY'S IRONWORKS · DESIGN STUDIO`,
title "Design Studio — drag to rotate", subtitle "Every control one tap away
— no hidden menus · Configure, draw, export, quote". Action strip: Load
sample gate, Empty space (when a piece is loaded; both moved up from the
piece bar, same handlers), plus a status pill showing the current piece and
size (e.g. `Gate · 10 ft × 6 ft`) or `Empty workspace`.

**Row 2 — Workspace Tabs (new strip, scrollable):** the 7 existing tabs
restyled to the shell (active = solid copper, inactive = dark with border),
plus:
- **Drawings (new, working)** — renders `TechnicalDrawings.tsx` inside the
  studio for the first time (it previously lived only on the home page under
  the quote section). Follows the current piece (gate→gate, railing→railing,
  sculpture-base→sculpture, sign-frame→sign, patio-cover→patio — same mapping
  App.tsx already uses), browsable across all five drawings. Its Start Quote
  button calls the studio's `onUseInQuote`: when the drawing matches the
  configured piece the quote carries the live dimensions; otherwise the size
  reads `To measure — see drawing` and the description says measurements are
  to confirm with Ray — never a configured size on another piece's drawing.
- **Section cut — NOT YET WORKING (disabled, visible badge).** See below.

**3D view controls (new, real):** Zoom in, Zoom out, Reset view buttons in
the playback row beside Play Turntable / Freeze. Wired to the new scene
methods: `zoomBy(0.8)` / `zoomBy(1.25)` move the camera toward/away from the
target clamped to the orbit controls' min/max distance (same zoom the scroll
wheel gives); `resetView()` reframes on the loaded piece (same framing as a
piece change) or returns to the default (10, 7, 14) view on the empty
workspace. Disabled when the 3D viewport is not active or WebGL failed.

**Everything else kept and working** (no behavior changes): piece-type row,
Technical Drawing toggle (live canvas front elevation, PNG/PDF), 2D Blueprint
with photo dimensioning + scale calibration, Sign Lettering, Isometric view,
Color Studio, Pickets, Material Cut List, all six exports (DXF, STL, PDF Cut
Sheet, Blueprint PNG, Still PNG, Turntable Video), cut-file share links,
photo upload / 3D relief, fabrication file uploads, and Use This in My Quote.

## Button inventory

- Before: `DesignStudio3D.tsx` 96 `<button` blocks; `GallerySection.tsx` 1.
- After: `DesignStudio3D.tsx` 101 `<button` blocks; `GallerySection.tsx` 1.
- Net +5, all in the studio: Drawings tab (+1), Section cut (+1, disabled),
  Zoom in (+1), Zoom out (+1), Reset view (+1). Load sample gate / Empty
  space moved to Row 1 (no net change).

## Verification (at home, Nov 28)

- `bun x tsc --noEmit` — clean, exit 0.
- `bun x vite build` — succeeds (dist built; only pre-existing warnings:
  chunk-size note and a `__dirname` config-loader note).
- Served `dist/` with `bun x vite preview` at `/rays-ironworks-studio/`:
  index 200; `images/on-the-job.jpg` 200 (127,779 bytes, matches the source
  file exactly); both Beverly Hills images 200; the served JS bundle contains
  `on-the-job.jpg`, `NOT YET WORKING`, `Reset view`, `Zoom in`/`Zoom out`,
  and the brand chip.
- No exhaustive switch on `StudioTab` exists (all comparisons are `===`), so
  the new `'drawings'` tab value is safe. When the Drawings tab is active the
  3D viewport stays live below the drawings panel, matching the existing
  Sign/Color/Pickets pattern.

## NOT YET WORKING (honest list)

- **Section cut** — a true 3D section/clip view needs a clipping-plane build
  in `IronworksScene.ts` (no clipping support exists in the scene today). The
  button is disabled, carries a visible red `NOT YET WORKING` badge, and its
  title says plainly: "Section cut needs a clipping-plane build in the 3D
  scene — not yet working." It does not pretend to work.
- Nothing else added is unworking: every other new or moved button is wired
  to an existing working handler or a new verified scene method.

## Limits of this verification

- No headless browser binary exists in this VM, so the Angle 3 photo render
  and the lightbox click-through could not be watched in a real browser here.
  Verified instead by code (the third `<figure>` mirrors the other two
  exactly — same ResilientImage + `onOpenLightbox` handler pattern), served
  asset 200s, and bundle contents. A live-browser click-through is still
  open if Ray's parent agent wants it before the publish word.
