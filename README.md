# Veezha Veera – Into the Blood Wood

A single-page cinematic release experience built for the Moon Devs × Zone Studios AI-first software developer challenge (Option 1: Release Page). The experience opens inside the red-fog forest (`assets/entrance-forest.webp`), reveals the rain-soaked OM promotional poster (`assets/om-poster.webp`), transitions into the original 3:58 *Veezha Veera* video with synchronized chapters and Web Audio reactivity, and concludes with a poster-led ending, editorial release showcase, fullscreen artwork viewer, and credits.

## Local preview

- **Windows quick launch:** Double-click [`Start-Preview.cmd`](Start-Preview.cmd) to start the local server and open Chrome. Keep the terminal window open while viewing.
- **CLI server:** Run `npm run dev` (requires Node.js 22+, zero npm dependencies) and open `http://127.0.0.1:4173`.
- [`scripts/serve.mjs`](scripts/serve.mjs) serves static assets and streams `private-media/veezha-veera.mp4` with HTTP `206 Partial Content` byte-range support for responsive seeking.

## Engineering architecture

### Media playback & error recovery
- A single `<video id="media">` element in [`index.html`](index.html) drives playback, chapter tracking, seek scrubbing, mute/volume, `Fit`/`Fill` aspect switching, and fullscreen (`#journey`).
- Playback starts strictly on user interaction (**Enter the experience** or **Continue muted**), with automatic muted fallback if a browser rejects unmuted `play()`.
- If `private-media/veezha-veera.mp4` is unavailable, [`src/app.js`](src/app.js) surfaces a local file-picker recovery flow (`#video-file`) without breaking navigation or controls.
- Full technical details, configuration-driven reuse guide, and the submission report are documented in [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) and [`docs/SUBMISSION_REPORT.md`](docs/SUBMISSION_REPORT.md).

### Audio analysis pipeline & chapter synchronization
- **Authoritative clock:** `video.currentTime` drives chapter state (`src/release.js` `chapterAt()`), chapter strip progress (`--progress`), and shareable timestamp links (`?t=...#slug`).
- **Runtime analysis ([`src/audio.js`](src/audio.js)):** Initializes `AudioContext` + `AnalyserNode` (`fftSize = 2048`) only after a user gesture with sound enabled—never requesting microphone access. Computes 6-band frequency RMS and spectral flux to detect bass swell and percussion transients.
- **Precomputed cues ([`src/cinematic-cues.js`](src/cinematic-cues.js)):** Generated offline from the local soundtrack via [`scripts/analyze-audio.mjs`](scripts/analyze-audio.mjs) so timing pulses stay deterministic even when muted or when cross-origin audio analysis is unavailable.
- **Four chapters:**
  - `I` (`0:00`) **The Entrance** — dark forest, red haze, horizontal masked reveal with blur-to-sharp settle.
  - `II` (`0:40`) **The Blood Wood** — crimson tint, embers, bass-reactive accent rule.
  - `III` (`1:50`) **The Storm** — cold storm-grey/crimson lighting, directional reveal, and Canvas 2D rain pulsed by percussion transients.
  - `IV` (`2:20`) **The Awakening** — warm ivory highlights, expanded letter-spacing reveal, settling particle density.

### Rain, blood splatter, ticket tear, fog & parallax motion
- **Signature Blood Ink × Cinema Ticket ([`src/ticket.js`](src/ticket.js)):** Replaces a standard entry button with a notched two-piece vintage admission ticket (`OM / UDHIRAM · ADMIT ONE · 001`). Hover spreads dark crimson ink organically via SVG blot masks across the main ticket body while leaving the detachable stub in warm ivory paper. Activation unlocks `AudioContext` and calls `video.play()` immediately in the user gesture, plays an optional quiet procedural paper-tear burst when unmuted, sequences perforation breakage (`0–750ms`) with Canvas 2D paper-fiber fragments, separates both halves along complementary jagged SVG clip paths, and preserves the opening poster until media playback is ready.
- **Audio-reactive blood splatter ([`src/blood.js`](src/blood.js)):** Pooled Canvas 2D impact engine synchronized to the single Web Audio analyser and verified onset timestamps (`majorImpacts: [94.12, 133.75, 136.78, 173.06]` from [`scripts/analyze-audio.mjs`](scripts/analyze-audio.mjs)). Uses a three-level impact hierarchy (Level 1 subtle bass vignette/mist, Level 2 percussion edge splatters with `680–1320ms` lifetime, Level 3 climax corner splatters with `1550–2380ms` lifetime), keeps the central video frame and overlays protected within outer margins, and clears cleanly on seek, pause, tab hide, or replay.
- **3-mode Effects preference (`FX: Full` / `FX: Subtle` / `FX: Off`):** Available in the player control bar (`#visual-effects`), defaulting to `Subtle` on mobile/low-core devices and `Off` under `prefers-reduced-motion: reduce`.
- **Canvas 2D rain ([`src/rain.js`](src/rain.js)):** Renders angled multi-depth rain streaks only during the opening poster reveal, Chapter III (*The Storm*), and the ending sequence. Automatically reduces particle count on mobile/low-core devices, caps DPR at `1.5`, and halts its `requestAnimationFrame` loop via `IntersectionObserver`, `visibilitychange`, `Effects` toggle, and `prefers-reduced-motion`.
- **Cursor parallax ([`src/parallax.js`](src/parallax.js)):** Smoothly interpolates `--px`/`--py` on fine-pointer desktop screens (`>= 760px`) across background forest, poster, and foreground weather layers while keeping typography stationary, and disables itself on touch devices, reduced motion, or video entry.
- **Typography & UI reveals:** CSS-first masked line reveals (`clip-path`, `transform`, `opacity`), sticky editorial header transition, active section underline, smooth `<details>` height interpolation for film credits, and a native `<dialog id="artwork-viewer">` lightbox with `Escape` closing and focus restoration.

### Poster optimization & responsive art direction
- Preserved original [`assets/om-poster.jpg`](assets/om-poster.jpg) (`1024×576`, 384 KB) and generated WebP derivatives:
  - [`assets/om-poster.webp`](assets/om-poster.webp) (`1024×576`, 163 KB) for desktop opening, ending, release showcase, and lightbox.
  - [`assets/om-poster-mobile.webp`](assets/om-poster-mobile.webp) (`540×720`, 82 KB) art-directed portrait crop around the central character for mobile portrait (`<= 760px`) opening/ending without overlapping UI text over the character or original poster lettering.
- Desktop opening places typography in the upper-left and upper-right dark canopy negative space around the central character, keeping the face, weapons, lower-left `DHANUSH / OM` mark, and lower-right `16.10.26` text clear.

## Accessibility & performance
- Keyboard shortcuts during playback: `Space` (play/pause), `M` (mute), `F` (fullscreen), `1`–`4` (jump to chapters), and arrow keys (seek ±5s / volume ±5%).
- Full `prefers-reduced-motion: reduce` support: skips staged intro delays, disables rain/parallax/ambient animations, and uses instant chapter cuts.
- Measured in local headless Chrome (`1440×900` & `390×844`): CLS `0.0002`, zero console/page errors, zero horizontal overflow across `360`, `390`, `768`, `1024`, and `1440` CSS pixels.

## Build and checks

```sh
npm run lint
npm run build
node scripts/standalone.mjs
node moondevs-smoke.mjs
```

- `npm run build` outputs the static site to `dist/`.
- `node scripts/standalone.mjs` bundles CSS, JS modules, artwork, and the local MP4 into `dist/Blood-Wood-Preview.html` for offline single-file viewing.

## Asset attribution, provenance & limitations
- **Song & film credits:** Supplied from Divo Music metadata for *Veezha Veera* (*OM – Chapter 1: Udhiram – The Blood Wood*).
- **Poster provenance & discrepancy note:** `assets/om-poster.jpg` was supplied locally as a development asset; its provenance and distribution rights have not been independently verified, and it is not claimed as verified official artwork. The poster text reads `Chapter — Mudhirathum Blood Moon` and lists a `16.10.26` theatrical release date, whereas the Divo Music single metadata lists *OM – Chapter 1: Udhiram – The Blood Wood*; both are preserved transparently rather than altered.
- **Rights & private media:** All original music, artwork, logos, and film rights belong to their respective owners. `private-media/` and `*.mp4` are excluded from Git via `.gitignore` for private local viewing; public deployment of restricted media remains subject to rights verification and explicit user approval.
- **AI-assisted workflow:** Built iteratively with AI-assisted engineering for Web Audio analysis, Canvas 2D rain/parallax orchestration, responsive art direction, and automated headless Chrome verification.
- **Known limitations:** Live Web Audio frequency analysis on remote cross-origin streams requires CORS headers (`crossorigin="anonymous"` is set, with deterministic `cinematicCues` fallback if blocked). Full end-to-end visual verification was conducted locally against `127.0.0.1` in headless Chrome.
