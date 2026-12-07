# Architecture — Into the Blood Wood Release Engine

Zero-dependency, configuration-driven static release engine built for cinematic music and film campaigns.

---

## 1. Module Graph

```text
index.html (semantic shell: single visible H1 #entrance-title on load)
  └── src/app.js (state machine, attemptId cancellation, heading sync, shortcuts, teardown)
        ├── src/release.js (releaseConfig manifest: track, chapters, officialVideo, ticket, credits, FX)
        ├── src/media.js (Mode A/B/C resolver, CAPABILITIES descriptors, official embed mount)
        ├── src/site.js (config hydration, ticket label sync, <dialog> viewer, nav & section observers)
        ├── src/atmosphere.js (chapter tinting + Web Audio / offline cue fusion + 3-level impact gating)
        │     ├── src/audio.js (Web Audio API AnalyserNode: 6-band RMS + spectral flux beat detector)
        │     └── src/cinematic-cues.js (SHA-256 verified offline onset timestamps from analyze-audio.mjs)
        ├── src/blood.js (pooled Canvas 2D organic blood splatter, tendrils, droplets & crimson mist)
        ├── src/rain.js (Canvas 2D angled multi-depth rain with viewport/visibility/device throttling)
        ├── src/ticket.js (Blood Ink x Cinema Ticket hover mask, sequential tear choreography & particles)
        └── src/parallax.js (rAF-lerped cursor parallax for fine-pointer desktop)
```

---

## 2. Experience State Machine & Cancellation Token

[`src/app.js`](../src/app.js) governs the player lifecycle through explicit states on `#journey[data-state]`:

```text
intro ──▶ entering (ticket tear 0–750ms) ──▶ loading (1050ms+) ──▶ playing ◀──▶ paused ──▶ ended
  ▲          │                                   │                    │                     │
  │          └──────────── cancelAttempt() ◀─────┴── stall (4800ms)   └────▶ error ─────────┘
  └────────────────────────── closeOfficialEmbed() ◀──── official (Mode C embed)
```

- **Strict state isolation (`src/styles.css`):** `player-ui`, `media-controls`, `chapter-panel`, `blood-canvas`, and `playback-atmosphere` are hidden and marked `inert` during `intro`, `entering`, `loading`, and `official`.
- **Attempt cancellation (`activeAttemptId`):** Every entry click increments `activeAttemptId`. Clicking **Cancel** (`#entry-cancel`) increments `activeAttemptId`, pauses `<video>`, clears timers, and resets the ticket. Late `playing` or `error` events from invalidated promises immediately call `video.pause()` without mutating state.
- **Retry & Muted Invariant:** Clicking **Retry** (`#entry-retry`) after a stall calls `video.load()` cleanly while honoring `requestedSound` (muted stays muted) without forcing a duplicate tear animation.
- **Dynamic Single-H1 Hierarchy (`syncHeadingHierarchy()`):**
  - Pre-entry (`intro`, `entering`, `loading`, `error`): `h1#entrance-title` is the sole visible `<h1>`; `#title` in `#chapter-panel` is `<h2>`.
  - Playback / Ended (`playing`, `paused`, `ended`): `#title` promotes to `<h1>` (`h2#entrance-title` hidden after fade-out).
  - Official Embed (`official`): sr-only `<h1>` inside `#embed-bar` preserves landmark continuity cleanly.

---

## 3. Capability-Aware Media & Preload Architecture

1. **Non-failing Startup ([`src/media.js`](../src/media.js)):** Instead of hardcoding `src="./private-media/veezha-veera.mp4"` in initial DOM (which causes `404` errors on clean checkouts), `initMediaSource()` checks `/api/media-status` (with generic HTTP `HEAD` fallback) and resolves:
   - `local-direct` (`Mode A`): attaches `video.src`, enables Web Audio FFT, blood/rain canvases, cues, and `Fit`/`Fill`.
   - `rights-cleared-demo` (`Mode B`): uses optional `release.publicMediaPath` when configured.
   - `unavailable` / `official-embed` (`Mode C`): offers verified Divo Music YouTube (`youtube-nocookie.com/embed/-ZnYdmreOrk`) or local MP4 file-picker without broken errors or fake reactive overlays.
2. **Evidence-Backed Preload Strategy (`preload="metadata"` -> hover/click `auto`):**
   - Inspecting `private-media/veezha-veera.mp4` (`122,312,565 B`) via Node MP4 box parsing showed `moov` at byte offset `122,137,968` (after `mdat`, `fastStartMoovBeforeMdat: false`).
   - Benchmarking three strategies in Chromium CDP showed unconditional `preload="auto"` downloads **8.43 MB** of MP4 before click (`9.86 MB` page total) for virtually zero start-time advantage over `preload="metadata"` (`897 KB` MP4 pre-click, **-89.4% MP4 pre-entry transfer**, identical `108 ms` first-frame time). Keeping `preload="metadata"` initially and promoting to `auto` on ticket `pointerenter`/`focus` or click minimizes mobile/slow-network stalls while keeping hover starts instantaneous.

---

## 4. Mobile Player Controls (`<= 560px`)

At `360px` and `390px` viewports, `.controls-bar` renders a clean single-row primary shelf (`[Play 44px] [Sound 44px] [0:00 / 3:58 (tabular-nums)] ... [Options 44px] [Fullscreen 44px]`) with `>= 8px` clear spacing around timestamps and zero label wrapping. Clicking `#options-toggle` expands `#controls-options` (`[Volume slider]`, `[Fit/Fill]`, `[Effects: Full/Subtle/Off]`) as an accessible popover above the bar (`Escape` / outside-click dismissal).

---

## 5. Adapting the Engine for Another Release

1. Update [`src/release.js`](../src/release.js) (`release`, `chapters`, `officialVideo`, `ticket`, `facts`, `links`, `songCredits`, `filmCredits`, `effects`).
2. Supply local MP4 under `private-media/` (or configure `release.publicMediaPath` with a cleared public clip) and artwork in `assets/`.
3. Regenerate [`src/cinematic-cues.js`](../src/cinematic-cues.js) using [`scripts/analyze-audio.mjs`](../scripts/analyze-audio.mjs).
4. Run `npm run lint`, `npm run build`, `npm test`, and `npm run test:regression`.
