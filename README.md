# Veezha Veera — Into the Blood Wood

[![Release Entrance Preview](./docs/preview-entrance.png)](./index.html)

A configuration-driven single-page release experience crafted for **The Moon Devs × Zone Studios AI-first developer challenge (Option 1: Release Page)** showcasing ***Veezha Veera***, a Tamil single from *OM – Chapter 1: Udhiram – The Blood Wood*.

- **Live Preview:** https://release-page-kappa.vercel.app/ *(previous performance-optimized build; latest local typography & viewport-framing refinement verified locally and awaiting approval before redeploying)*
- **Source Repository:** https://github.com/Hvsr1984/Release-page *(latest refinement committed locally pending approval before push)*

---

## Quick Start (Clean Checkout or Full Local Media)

Requires **Node.js 22+** and zero npm dependencies.

```sh
# 1. Start local preview server + open Google Chrome (works cleanly with OR without private-media/)
npm run start

# Or start only the local HTTP + byte-range server at http://127.0.0.1:4173
npm run dev
```

### Verification Commands

| Command | Purpose |
| :--- | :--- |
| `npm run lint` | Runs `node --check` syntax validation across all `src/` and `scripts/` modules |
| `npm run build` | Builds deployable static assets into `dist/` |
| `npm run standalone` | Generates self-contained `dist/Blood-Wood-Preview.html` (embeds local MP4 if present, clean fallback if absent) |
| `npm run preview:check` | Verifies static HTML/module serving and byte-range streaming (`206` when local MP4 present, clean mode when absent) |
| `npm test` | Runs `moondevs-smoke.mjs` unit, DOM/ID, heading, chapter boundary, cue integrity & HTTP range checks |
| `npm run test:regression` | Runs headless Chromium E2E checks: clean checkout + official embed, slow-stream stall/cancel/muted-retry, `360px` controls geometry |

---

## Capability-Aware Media Modes (Local vs Hosted / Clean Checkout)

`private-media/` and `*.mp4` are excluded from Git via `.gitignore`. [`src/media.js`](src/media.js) probes `/api/media-status` (or HTTP `HEAD`) and adapts capabilities automatically without throwing broken `404` requests on startup:

| Mode | Trigger | Capabilities Enabled | Behavior |
| :--- | :--- | :--- | :--- |
| **Mode A (`local-direct`)** | `private-media/veezha-veera.mp4` present OR user picks a local `.mp4` via file picker | Full Web Audio 6-band FFT + onset cues, Blood Splatter FX, Canvas Rain, Chapter IV sync, Custom Seek/Volume, `Fit`/`Fill` | HTTP `206` local streaming (`preload="metadata"` -> `auto` on ticket hover/focus/click) |
| **Mode B (`rights-cleared-demo`)** | Reserved `release.publicMediaPath` slot in [`src/release.js`](src/release.js) (`null` by default) | Direct `<video>` controls, optional Web Audio FFT (`Fit`/`Fill`, volume, seek) | Used only when a cleared public asset is configured |
| **Mode C (`official-embed`)** | Clean checkout (`private-media/` absent) or recovery fallback button **Watch official video** | Official verified **Divo Music** YouTube embed (`youtube-nocookie.com/embed/-ZnYdmreOrk`) | Honestly disables local-only audio FFT, `Fit`/`Fill`, and custom effect toggles over the external iframe |

---

## Core Engineering & Interaction Features

- **Blood Ink × Cinema Ticket Entrance ([`src/ticket.js`](src/ticket.js)):** Asymmetric parchment ticket (`OM / UDHIRAM · ADMIT ONE · PLAY VEEZHA VEERA · CH. I–IV`). Hover fills the main body with deep crimson ink while leaving the detachable stub untouched; clicking fires `video.play()`, unlocks Web Audio (when sound is enabled), tears 8 perforation segments (`750ms`), emits Canvas 2D paper-fiber fragments, and transitions into playback—or into non-blocking loading/stall recovery (`Loading video…` -> `Retry` / `Watch official video` / `Choose local MP4` / `Cancel`).
- **Stall Cancellation & Muted Invariant ([`src/app.js`](src/app.js)):** Monotonic `attemptId` tokens prevent stale `play()`/`playing` events from hijacking the viewport after clicking **Cancel**, and **Continue muted** retries stay strictly muted.
- **Audio-Reactive Atmosphere & Pooled Blood Engine ([`src/atmosphere.js`](src/atmosphere.js), [`src/audio.js`](src/audio.js), [`src/blood.js`](src/blood.js), [`src/rain.js`](src/rain.js)):** Single `<video id="media">` clock (`video.currentTime`) drives chapter transitions (`I–IV`), Web Audio 6-band FFT + spectral flux onset detection, precomputed deterministic onset cues ([`src/cinematic-cues.js`](src/cinematic-cues.js)), 3-level margin-protected Canvas 2D splatters (`Effects: Full` / `Subtle` / `Off`), and selective Chapter III rain.
- **Responsive Controls & Semantic Accessibility:** Single dynamic `<h1>` maintained across intro (`#entrance-title`), playback (`#title`), and official embed states; `tabular-nums` time readout with accessible `#options-toggle` drawer at `<= 560px` (`360px`+ safe with `>= 44px` touch targets); native `<dialog id="artwork-viewer">` modal with focus restoration; full `prefers-reduced-motion: reduce` support.

---

## Documentation Index

- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — Module graph, state machine, mobile control design, preload benchmark summary, and reuse guide.
- [`docs/PERFORMANCE_REPORT.md`](docs/PERFORMANCE_REPORT.md) — Asset optimization, production bundling/fingerprinting, chapter thumbnail preloading, and Lighthouse benchmarks.
- [`docs/MEDIA_PROVENANCE.md`](docs/MEDIA_PROVENANCE.md) — Complete file-by-file media inventory, `vercel.json` Blob governance status, and rights verification boundaries.
- [`docs/SUBMISSION_REPORT.md`](docs/SUBMISSION_REPORT.md) — Audit resolution matrix (`A01`–`A07`), verified test/measurement matrix, and unverified constraints.
- [`docs/INTERVIEW_PREP.md`](docs/INTERVIEW_PREP.md) — Technical & architectural walkthrough notes grounded in the repository.

---

## AI Tools Declaration & Limitations

- **AI tools used:**
  - **Google Antigravity** (codebase engineering, refactoring, test automation, headless Chromium CDP profiling & screenshot inspection).
  - **ChatGPT** (independent audit report [`Moon-Devs-Release-Audit.pdf`](../../Downloads/Moon-Devs-Release-Audit.pdf) used to identify findings `A01`–`A07`).
- **Known limitations:**
  - Headless Windows Chromium CDP telemetry, 11-viewport geometry assertions (`1920×1080` to `360×800`), throttled `200 KB/s` cold-cache tests, and clean-checkout checks were verified locally; real physical mobile hardware (iOS Safari / Android Chrome) was not tested directly.
  - Because `ffmpeg`/`ffprobe` is not installed in this environment, MP4 box layout (`moov` @ tail offset `122,137,968`) was parsed directly in Node and visual states are verified via headless PNG screenshots.
  - Latest UI/UX typography and viewport-framing changes remain **local only** (committed on local `main`) pending explicit user approval before pushing to GitHub or deploying over the live Vercel production URL.
