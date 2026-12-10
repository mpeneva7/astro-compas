# Цветен Свят! – children's coloring book (ages 2–4)

Offline-first, installable PWA built with React + TypeScript + Vite and a custom Canvas 2D drawing engine.
No backend, accounts, analytics, CDN or network access at runtime. Pictures are **session-only**: every new launch starts clean.

> Lives in `coloring-book/` because the surrounding repository is an unrelated static website.

## Commands

```bash
cd coloring-book
npm install
npm run dev                 # dev server (http://localhost:5173)
npm run build               # typecheck + production build + service worker -> dist/
npm run preview             # serve dist/ (service worker + install work here)
npm test                    # unit tests (regions, palettes, history, stamper, export, all illustrations)
npm run validate:illustrations   # per-illustration outline/leak report
npm run build && npm run test:e2e        # 29 browser acceptance checks (needs Chromium + playwright)
node tests/e2e/viewports.mjs             # layout checks at the 7 target viewports
npm run make:assets         # regenerate illustration thumbnails
```

## Install

Serve `dist/` over **HTTPS** (or `localhost`) – any static host works; the build uses relative paths so it can live in a sub-folder.

- **Android / Chrome / Edge (tablet, desktop):** open the URL → *Install app* (address-bar icon / menu). Runs standalone.
- **iPad / iPadOS (Safari):** open the URL → Share → *Add to Home Screen*. Wait for the first load to finish once; afterwards it works offline.
- **Desktop Chrome/Edge:** install icon in the address bar.

The service worker precaches every asset (fonts, illustrations, thumbnails, code), so after the first load the app needs no connection.

## Native packaging (optional; **not built in this environment**)

No Android SDK, Xcode, Windows or macOS toolchain was available here, so **no APK, installer, DMG or Xcode project was generated or tested**. The web build is structured for them:

- **Capacitor** (Android APK / iPad Xcode project): `capacitor.config.json` is included.
  ```bash
  npm i @capacitor/core @capacitor/cli @capacitor/android @capacitor/ios @capacitor-community/media
  npm run build && npx cap add android && npx cap add ios && npx cap sync
  npx cap open android      # build APK in Android Studio
  npx cap open ios          # sign + build in Xcode
  ```
  Saving to the photo library uses `Capacitor.Plugins.Media.savePhoto` (see `src/drawing/export/save.ts`); with the community Media plugin installed it is used automatically, otherwise the web share sheet / download is used. Add the iOS `NSPhotoLibraryAddUsageDescription` / Android media permission; permission is only requested when the child taps Save. *Untested.*
- **Tauri** (Windows installer, macOS .app/.dmg): `npm i -D @tauri-apps/cli && npx tauri init` with `frontendDist: ../dist`, `beforeBuildCommand: npm run build`, then `npx tauri build` on the target OS. *Untested.*

## Architecture

```
src/
  config/        palettes.ts (3×24 colours), brushes.ts (all brush numbers), illustrations.ts (registry)
  drawing/       engine/ (ColoringEngine + pointer input, no React), brushes/ (stamper, materials),
                 textures/ (procedural tips, paper/wax grain, glitter), regions/ (detection, loader, worker,
                 validator), history/ (patch undo), export/ (PNG compose + save), session.ts
  screens/       Library/, Coloring/      components/  styles/tokens.css (design tokens)
tests/           unit tests + e2e/ (Playwright)
public/          illustrations/<category>/, icons/, manifest.webmanifest
```

Layers (bottom → top): white page (CSS) · region label map (invisible, 2048², never drawn) · paint canvas + live-stroke canvas · outline canvas (black ink, always on top, never modified by any tool).

- **Resolution:** logical 1024² coordinates, rendered at 2× (2048²). Export is a true 2048² render of the layers (white + paint + outlines), not a screenshot. Display scaling is pure CSS, so resizing/rotating never touches the artwork. The scale is `WORK_SCALE` in `drawing/constants.ts` (lower it to save memory on weak devices).
- **Regions:** the outline is rasterised, ink = gray < 140, ink is dilated 2 px to close tiny gaps, connected areas are labelled, then the dilated pixels are handed back to the nearest region (so colour still reaches the ink). Specks are merged. Runs in a Web Worker; the map is cached per illustration (small LRU). Works for PNG and SVG alike (the supplied SVGs are single traced paths, so they have no explicit regions).
- **Region lock:** the region under the first touch is fixed for the whole gesture and every instrument (incl. eraser) is clipped to it; a touch on an outline snaps to the nearest region within 14 logical px, otherwise is ignored. Bucket = same lookup, replaces the region's content.
- **Instruments:** stamped textured tips (pencil / crayon, 4 deterministic variants each, dynamically tinted) filtered by *stationary* grain (paper / wax tiles in canvas coordinates) per stamp, so repeated passes fill the paper valleys and build up; marker is a hard round tip, opacity 1, no grain, no accumulation. Pointer input is interpolated, coalesced and batched per animation frame.
- **Materials (palette):** regular · sparkling = pigment + static glitter (fine particles, soft highlights, gold/silver glints) masked by the pigment alpha · neon = denser deposit, no glow.
- **Undo/redo:** dirty-rectangle patches (never full-canvas snapshots), swapped on undo/redo, min 30 / max 60 actions with a 320 MB budget.
- **Session:** coloring lives only in memory (`drawing/session.ts`); nothing in localStorage/IndexedDB. Navigation within a session keeps it; reload/relaunch resets it.

## Adding content

- **Illustration:** put a square black-on-white PNG/SVG in `public/illustrations/<category>/`, run `npm run make:assets` (thumbnail), add one `entry(...)` line in `src/config/illustrations.ts`, run `npm run validate:illustrations`. Categories with no illustrations (Unicorns) are hidden until you add some.
- **Category:** add it to `CATEGORIES` in the same file. **Palette:** add a 24-colour entry in `config/palettes.ts` (+ a material in `brushes/materials.ts` if it needs an effect). **Instrument:** add parameters in `config/brushes.ts` and a tip in `textures/`.
- **Asset requirements:** square (1:1), white background, solid black outline, large closed areas, outline gaps < 4 px (wider gaps leak; the validator reports them).

## Deviations from the Figma file / brief, and limitations

- The Figma export is a *prototype*: its home/landing screen, "brush" tool, size stepper, "clear all" button, tip text and per-card numbering were **dropped** (brief: two screens, no brush settings, no accidental destructive actions, 4 instruments). Layout of the coloring screen is re-arranged (tools left, palettes right in landscape; stacked in portrait) to keep 56 px+ touch targets. Colours, Nunito font, radii, shadows, category cards and picture cards follow the design. The hero image (`boy-coloring.png`) is unused.
- The Material Symbols icon font (Google CDN) was **replaced by inline SVG** illustrations of the instruments (no external dependency); Nunito is bundled via `@fontsource-variable/nunito`.
- The Figma file has no app icon (its favicon is the generic Make scaffold mark); `public/icons/` contains an icon I drew in the design's style – **replace with an official one if available**.
- 14 illustrations are included: Mermaids (3), Dinosaurs (5), Princesses (3), Animals (3). **No Unicorn art was supplied**, none was invented. The supplied boy-with-crayons picture has no category and is unused.
- Paint and glitter share one raster layer (instead of separate layers 2 and 3) so erase/undo/over-painting remove glitter exactly with its pigment.
- Sparkling-palette Bulgarian colour names are my own (the design only names the regular and neon palettes). Texture/brush numbers were tuned visually from the initial values (added per-stamp `flow`; edge softness reduced).
- The outline validator flags 3 shipped pictures (dino-grass-1/-2, princess-butterfly-3) whose source art has deliberate open strokes (≈4–14 px) – head and neck are one region there. Not a bug; fix by closing the line in the source art if separate regions are wanted.
- The region lock ignores touches that start outside any region and does not retarget mid-stroke (by design).
- Undo history is not kept when leaving a picture (the coloring is).
- **Not verified:** real tablets/touch hardware, iOS Safari/iPadOS install, Android install, frame rate on tablets, stylus. Tested: Chromium (desktop, mouse) incl. offline via the service worker, 7 viewports, production build. Canvas memory is ~100 MB while coloring (2048² layers); very old iPads may need `WORK_SCALE = 1.5`.
