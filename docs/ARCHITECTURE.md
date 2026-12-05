# Architecture — Into the Blood Wood Release Engine

This project is structured as a zero-dependency, configuration-driven static release engine designed for cinematic film and music campaigns.

## 1. Module Graph

```text
index.html (semantic SSR shell + fallback markup)
  └── src/app.js (orchestration, media lifecycle, shortcuts, teardown)
        ├── src/release.js (releaseConfig manifest: track, film, chapters, facts, links, credits)
        ├── src/site.js (config hydration, credits rendering, <dialog> viewer, nav & reveal observers)
        ├── src/atmosphere.js (chapter tinting + Web Audio / offline cue fusion + 3-level impact gating)
        │     ├── src/audio.js (Web Audio API AnalyserNode: 6-band RMS + spectral flux beat detector)
        │     └── src/cinematic-cues.js (SHA-256 verified offline onset timestamps from analyze-audio.mjs)
        ├── src/blood.js (pooled Canvas 2D organic blood splatter, tendrils, droplets & crimson mist)
        ├── src/rain.js (Canvas 2D angled multi-depth rain with viewport/visibility/device throttling)
        ├── src/ticket.js (Blood Ink x Cinema Ticket hover mask, sequential tear choreography & paper particles)
        └── src/parallax.js (rAF-lerped cursor parallax for fine-pointer desktop)
```

## 2. Configuration-Driven Reusability

To adapt the engine for a new release without modifying player or orchestration logic:
1. Update [`src/release.js`](../src/release.js): set `release`, `chapters` (timestamps, numerals, slugs, colors, intensity, rain weight), `facts`, `links`, `songCredits`, and `filmCredits`.
2. Replace media in `private-media/` (served dynamically by [`scripts/serve.mjs`](../scripts/serve.mjs) with `206 Partial Content` byte-range support) and artwork in `assets/`.
3. Regenerate [`src/cinematic-cues.js`](../src/cinematic-cues.js) from the audio track using `scripts/analyze-audio.mjs`.
4. Run `npm run lint`, `npm run build`, and `node scripts/standalone.mjs`.

At startup, `initSite(releaseConfig)` in [`src/site.js`](../src/site.js) hydrates the chapter strip (`[data-cue]`), release facts, streaming links, and credit counts from the manifest, while [`src/app.js`](../src/app.js) derives keyboard shortcuts (`1`–`9` up to `chapters.length`) and chapter counters dynamically.

## 3. Authoritative Playback Clock & Audio Synchronization

- **Single source of truth:** `<video id="media">` is the sole media element and `video.currentTime` is the authoritative clock for chapter transitions (`chapterAt()`), progress bars (`--progress`, `--seek-fill`), timestamp sharing (`?t=...#slug`), and cue lookups.
- **Dual-layer reactivity:**
  - **Runtime Web Audio ([`src/audio.js`](../src/audio.js)):** Lazily constructs `AudioContext` + `AnalyserNode` (`fftSize = 2048`) strictly after a user gesture with audio enabled. Computes 6 frequency bands (`20 Hz – 12 kHz`) with adaptive peak decay (`Math.exp(-delta * 0.23)`) and spectral flux onset detection (`refractory > 190ms`) to drive `--bass`, `--attack`, and `--air` CSS custom properties. Never requests microphone permissions.
  - **Offline onset cues ([`src/cinematic-cues.js`](../src/cinematic-cues.js)):** Binary-searched against `video.currentTime` in [`src/atmosphere.js`](../src/atmosphere.js) (`cueStrength()`) with exponential decay (`exp(-elapsed * 8)`), guaranteeing deterministic visual accents during muted entry or cross-origin environments where `MediaElementAudioSourceNode` is restricted.
- **State resilience:** Seeking, pausing, tab switching (`visibilitychange`), scrolling out of view (`IntersectionObserver`), and replaying all reset or pause animation-frame loops cleanly, with teardown cleanup on `pagehide`.
- **Three-level blood splatter engine ([`src/blood.js`](../src/blood.js)):**
  - Reuses the single `AudioContext` / `AnalyserNode` from `src/audio.js` plus verified climax timestamps (`releaseConfig.effects.majorImpacts`) and per-chapter profiles (`chapter.blood`) in `src/release.js`.
  - Pre-allocates fixed splatter, droplet, and mist pools (`maxActiveSplatters: 5`, `maxDroplets: 72`, `maxMists: 10`; halved on mobile) with organic multi-blob + tapered tendril silhouettes in dried-blood/crimson tones (`#38080D`, `#650D16`, `#8C1522`, `#B52A35`).
  - Protects the central subject zone (`outerEdgeRatio: 0.17`), bottom controls, and active chapter title overlays, clearing active particles on `seeking`, `pause`, `ended`, `visibilitychange`, and `FX: Off`.

## 4. Visual Systems & Responsive Art Direction

- **Staged opening (`intro` → `forest` → `poster` → `ready`):** Begins in the red-fog forest (`assets/entrance-forest.webp`), crossfades the OM poster via `clip-path` + opacity, activates Canvas 2D rain, and reveals split-line typography. All entry controls remain clickable from `0ms`—never forcing an unskippable intro.
- **Negative-space framing:** On desktop, typography occupies the upper-left and upper-right dark canopy regions (`grid-template-columns: minmax(220px, 34%) 1fr minmax(230px, 31%)`) so the central character, weapons, lower-left `DHANUSH / OM` mark, and lower-right `16.10.26` release date stay unobstructed. On portrait mobile (`<= 760px`), `<picture>` serves `assets/om-poster-mobile.webp` (`540×720` centered character crop) above a bottom gradient scrim.
- **Accessible Artwork Viewer:** Clicking **View artwork** opens a native `<dialog id="artwork-viewer">` displaying the uncropped `16:9` poster (`object-fit: contain`), supporting `Escape` dismissal, backdrop click dismissal, and focus restoration.

## 5. Signature Entrance Interaction — Blood Ink × Cinema Ticket

- **Creative rationale:** Combines physical theatrical admission (`#DFD7C5` / `#EDE5D4` paper, `001` stub, decorative barcode, semi-circular notches, jagged seam) with organic dark crimson pigment (`#650D16` / `#76151E`) so entering the site feels like gaining admission to *The Blood Wood*.
- **SVG masks & geometry:** `#ticket-body-clip` and `#ticket-stub-clip` use complementary `objectBoundingBox` paths with interlocking jagged fiber teeth along the `77% / 23%` seam; `.ticket-ink-svg` expands irregular ink clusters across the paper fiber on hover/focus without affecting the untouched stub.
- **Choreography & media readiness:** Clicking `#enter-experience` (or `#enter-muted`) invokes `video.play()` and `AudioContext.resume()` immediately inside the user gesture while running a `750ms` five-phase tear sequence (`press` → `perforating` with 8 staggered segments & 16 Canvas 2D paper fragments → `separating` → `dissolving` → `torn`). Entry completes once both the tear finishes and `video` fires `playing`, resetting the intact ticket cleanly if playback errors.
- **Accessibility & performance:** Real `<button type="button">` with `aria-label`, decorative elements marked `aria-hidden="true"`, particle pool cleared on completion/`pagehide`, magnetic hover capped at `3px` on fine-pointer desktop, and instant `180ms` crossfade fallback under `prefers-reduced-motion: reduce`.
