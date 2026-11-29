# Ironworks Photo Deskew — Landing Note
**Date:** Nov 29, 2026 (~03:05–03:15 AM PST)
**Repo:** `~/workspace/rays-ironworks-studio` (main HEAD 0df8bae — the live published app)
**Authorization:** Ray approved the Design Studio enhancement program Nov 29 ~02:32 AM ("go ahead and start your design enhancements"), Priority 1 = deskew first. **NOT committed, NOT pushed, NOT published. Nothing touches the live site.**

## What was landed

The AI Studio demo module "Ironworks Photo Deskew" (built Nov 29 in the tabs4pods playground, browser task 682bed70) was lifted into the real Design Studio as a step **before** the existing two-point scale calibration:

**Flow now:** upload photo → four draggable corner pins (1–4) on the original photo → **Straighten** (true homography) → the existing two-point calibration runs on the rectified image → dimensions read real-world lengths.

### Files changed
- **NEW `src/utils/photoDeskew.ts`** (639 lines) — lifted verbatim from the demo export zip (`browser-download-20261129T105645.345503146Z-0-ironworks-photo-deskew-nov-29-2026-2-50-19-am.zip`, 18 entries, 83,607 B). Pure TypeScript + Canvas, zero imports. Exports `computeHomography`, `rectifyImage`, `rectifyImageData`, `pixelsPerInchFromScale`, `photoWidthInches`, `spanPercentOfPhotoWidth`, `buildCalibrationExport`, `SCALE_PRESETS` (6 presets), `isHeicFile`, `isConvexQuad`, matrix helpers, `inchesToMm`/`mmToInches`, `distanceBetweenPoints`, `MM_PER_INCH`. Grep-verified: `computeHomography`, `rectifyImage`, `pixelsPerInchFromScale` all present; math untouched.
- **`src/utils/photoRelief.ts`** (+18 lines) — `UploadedPhoto3D` gained `originalDataUrl?: string` (the as-uploaded photo; pins live in its space) and `deskew?: PhotoDeskewRecord | null` (pins [TL,TR,BR,BL] normalized + rectified width/height px), plus the `PhotoDeskewRecord` interface (imports the `Point2D` type from photoDeskew).
- **`src/components/DesignStudio3D.tsx`** (+365/−1 lines) — the wiring, all inside the existing photo flow:
  - Deskew state: `deskewPins` (normalized [TL,TR,BR,BL], default corners), `deskewBusy`, `deskewError`, `deskewImgRef`, `deskewDragRef`, `deskewPhotoRef`; effect resets pins to corners when a different photo loads.
  - `deskewScaleReadout` useMemo: px/in + photo width in inches from the calibration + relief entry pixel size.
  - HEIC check in `handlePhotoFileSelected` (friendly message, before the generic image check).
  - Photo load sets `originalDataUrl` + `deskew: null`; load status text now says "Open the 2D Blueprint tab to straighten it before measuring".
  - `handleRemoveUploadedPhoto` clears deskew state.
  - `handleStraightenPhoto`: validates a convex quad, runs `rectifyImage` (maxOutputDimension 1600, preserveFullScene), swaps `dataUrl` to the rectified PNG data URL so the 3D relief, 2D Blueprint and calibration all run on the straightened image, clears dimensions + calibration, stores the deskew record.
  - `handleUndoStraighten`: restores `originalDataUrl`, clears deskew/dims/calibration, pins back to corners.
  - Pin drag handlers: pointer capture on the pin buttons, coords from the img's bounding rect.
  - Deskew section JSX at the top of the 2D photo toolbar: original-photo image with 4 numbered pin buttons + SVG quad outline, "Straighten photo" / "Straighten again" button, "Reset pins to corners", "Back to original photo" when rectified, readout "Straightened: W × H px" + px/in + photo width in inches when calibrated, and the honest note: *"A straightened photo is a corrected photo, not a measured drawing. Nothing here is labeled shop-ready."*
  - Preset buttons in the calibration prompt: all 6 `SCALE_PRESETS`; a click fills the known length in inches (integer plain, else toFixed(3)), sets unit 'in' and the feature label to the preset label. Ray's 500 mm (19.685 in) preset is tagged "Ray's calibration default"; the other five (8.5×11 in paper, 16 in cinder block, 8 in brick, 36 in walk door, 96 in 8 ft) are tagged "Standard size".

### Per-photo semantics kept
New photo starts UNCALIBRATED; changing or removing the photo clears calibration and deskew state. Inches first, mm alongside. No invented dimensions. Nothing is labeled "shop-ready" or "verified" anywhere.

## Verification (all at home, real deck-run photo)

Test photo: `~/workspace/ironworks-photos/beverly-hills-wip-20261129/0d2dff1e-89c6-4382-8a4f-5d5ea650a4c9-1_all_6099_10_n15a.jpg` (angled deck-run shot, 820,346 B, 2048×1536 px).

- `bun x tsc --noEmit` — **CLEAN (exit 0)**.
- `bun x vite build` — **succeeds** (dist/assets/index-Fl03_PIl.js, 1,473.57 kB); bundle contains "Straighten photo" and "36 in walk door".
- Headless check (`shot-deskew.mjs`, CDP pattern from the repo's check-drawings.mjs: vite preview on port 4173, chrome-headless-shell on 9223, BASE http://localhost:4173/rays-ironworks-studio/) — **8 of 8 checks PASS**:
  1. Photo upload (deck-run photo loaded)
  2. Deskew panel renders (section + 4 pins + Straighten button + original-photo img + "Not straightened")
  3. Straighten runs + readout — "Straightened: 1600 × 1200 px"
  4. Undo + re-straighten buttons present
  5. Pin drag + re-straighten — dragged pin 1 inward → "Straightened: 1600 × 1294 px", proving the homography ran on the dragged pins
  6. Calibration prompt after 2 taps — hint changed to "Calibration step 2: tap the second point…" after tap 1, prompt appeared after tap 2
  7. Calibration applies (preset + px/in readout) — "Calibrated: 36 in walk door (914.4 mm) = 36 in · Full photo width = 8 ft 2 in (98.5 in)", 16.24 px/in. Math hand-checked: taps at canvas (300,370)/(550,370) on the 1600×1294 rectified image span 584.8 px ÷ 36 in = 16.24 px/in; 1600 ÷ 16.24 = 98.5 in. Exact.
  8. Undo straighten restores original + uncalibrated
- Pixel probe confirmed the rectified photo actually renders in the blueprint canvas (photo pixels present, not flat background) both before and after straightening — the relief entry loads for the rectified PNG data URL.

### Screenshots (all under `~/workspace/rays-ironworks-studio/preview-shots/`)
- `deskew-01-pins.png` — deskew panel with pins on the original photo
- `deskew-02-straightened.png` — after straighten, 1600 × 1200 px
- `deskew-03-restraightened.png` — after pin drag + re-straighten, 1600 × 1294 px
- `deskew-04-calibrated.png` — calibrated state: "Calibrated: 36 in walk door (914.4 mm) = 36 in · Full photo width = 8 ft 2 in (98.5 in)", "SCALE: 36 IN" dimension line on the blueprint
- `deskew-05-undone.png` — after undo, back to original + uncalibrated

## What did NOT work (and how it was resolved)
- **Calibration taps failed twice before passing** — the cause was the test harness, not the app:
  1. Real CDP mouse clicks missed because the blueprint canvas sits below the fold (rect top 979 at a 900 px viewport, 1679 at 1600 px); `scrollIntoView` did not move it in the same synchronous evaluate.
  2. Synthetic `PointerEvent`s dispatched directly on the canvas did not reach the React `onPointerDown`/`onPointerUp` handlers (mode hint never changed), even though the canvas, mode ('calibrate'), and photo rect were all confirmed correct.
  3. **Fix that worked:** `scrollIntoView({ block: 'center', behavior: 'instant' })`, sleep 900 ms, re-measure the rect in a separate evaluate, then send real CDP `Input.dispatchMouseEvent` clicks at the in-viewport coords. Tap 1 then changed the hint to step 2, tap 2 opened the prompt, preset + Apply produced the correct readout. The check script (`shot-deskew.mjs`) now uses this pattern — keep it for future canvas-tap checks.
- **Known headless limitation, not an app bug:** WebGL does not start in the headless shell (THREE.WebGLRenderer context errors in the console), so the 3D viewport is untested headlessly; the 2D Blueprint tab is canvas-2D and works. The 3D relief on the rectified image still needs a real-browser eyeball check.
- **Demo-app flags carried over (not re-tested at home):** in the AI Studio demo, the calibration JSON *file* never landed from the cloud browser (verified on screen from the export object instead); preset buttons needed a second click the first time; the preview direct URL 403s in a fresh tab (open from the shared app inside AI Studio). The home landing does not export a calibration JSON file — that piece was not part of this landing.

## What is NOT done
- Not committed, not pushed, not published. Work is uncommitted in `~/workspace/rays-ironworks-studio` (modified: `src/components/DesignStudio3D.tsx`, `src/utils/photoRelief.ts`; new: `src/utils/photoDeskew.ts`, `shot-deskew.mjs`, `preview-shots/deskew-*.png`).
- No live-browser (real Chrome, with WebGL) check of the 3D relief on the rectified photo — headless only.
- Next piece in the program (on Ray's word): trace-over underlay, then Try It On overlay, then plasma cleanup — one piece at a time, each verified at home before the next. The lessons package, Tooling page, and futuristic reskin brief are prepared and waiting in the same repo directory.
