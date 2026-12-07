# INTO THE BLOOD WOOD.

### An Interactive Cinematic Music Release Experience

**Live Production Demo:** https://release-page-kappa.vercel.app/  
**Repository:** https://github.com/Hvsr1984/Release-page

> **Unofficial Creative Showcase:** Built for **The Moon Devs Software Developer Internship Creative Challenge (Option 1: Release Page)**. Not affiliated with or endorsed by the film producers, artists, or Divo Music.

[![Into the Blood Wood Entrance Preview](./docs/screenshots/entrance.webp)](https://release-page-kappa.vercel.app/)

---

## Project Concept

Rather than presenting a music track as a static banner with an embedded link, **Into the Blood Wood** frames ***Veezha Veera*** (second single from *OM – Chapter 1: Udhiram – The Blood Wood*) as an interactive four-chapter digital cinema screening.

A perforated paper admission ticket opens the screening with synchronized tearing choreography, blood-ink saturation, atmospheric rain, and real-time audio-reactive visual effects clocked directly to a single `<video>` timeline—flowing into high-contrast editorial **Release** and **Credits** sections.

---

## Key Features

- **Blood Ink Cinema Ticket Entrance:** Asymmetric SVG-clipped admission ticket (`OM / UDHIRAM · CH. I–IV · ADMIT ONE`) with directional blood-ink fill, 8-segment perforation tear, particle burst, `Continue muted` accessibility option, and non-blocking loading/stall recovery (`Retry`, `Cancel`, `Watch official video`, `Choose local MP4`).
- **Four Synchronized Chapters (`I–IV`):** Timed narrative transitions (*The Entrance* `0:00`, *The Blood Wood* `0:40`, *The Storm* `1:50`, *The Awakening* `2:20`) with eager preloaded `640×120` WebP thumbnails, `img.decode()` readiness, bounded retries, and keyboard hotkeys (`1–4`).
- **Audio-Reactive Visual Engine:** Single `<video>` clock drives a 6-band Web Audio `AnalyserNode` (`src/audio.js`) fused with deterministic SHA-256 verified onset cues (`src/cinematic-cues.js`), pooled Canvas 2D blood splatters (`src/blood.js`), and depth-batched Canvas 2D rain (`src/rain.js`) with offscreen/hidden `IntersectionObserver` pausing and low-power DPR scaling.
- **Custom Player & Engraved Seekbar:** Engraved timeline groove with chapter markers, custom rotating axe thumb interaction, `Fit`/`Fill` framing toggle, `Effects: Full / Subtle / Off` selector, fullscreen toggle, mobile options drawer (`<= 560px`), timestamp sharing (`?t=`), cinematic ending overlay, and instant **Replay**.
- **Editorial Navigation & Credits Program:** Sticky `56px` navigation bar (`Watch`, `Release`, `Credits`) aligned directly above target sections (`0 px` overlap), signature `#D4212C` full stop on `INTO THE BLOOD WOOD.`, two-column **Release** overview, and editorial **Credits** plate showcasing `41` song and film crew credits.

---

## Visual Preview

| Entrance Experience | Four-Chapter Player | Credits Editorial Program |
| :---: | :---: | :---: |
| ![Entrance](./docs/screenshots/entrance.webp) | ![Player](./docs/screenshots/player.webp) | ![Credits](./docs/screenshots/credits.webp) |

---

## Technology Stack

- **Core:** Semantic HTML5, Modern CSS3 (`clamp()`, CSS Grid, CSS custom properties, `@supports interpolate-size`, `prefers-reduced-motion`), Vanilla ES Modules (zero external runtime or npm dependencies).
- **Graphics & Audio:** Web Audio API (`AnalyserNode`), Canvas 2D API, inline SVG `<clipPath>` geometry.
- **Tooling & Hosting:** Node.js (`>= 22`) custom bundler/minifier with content hashing (`scripts/build.mjs`), custom HTTP byte-range server (`scripts/serve.mjs`), Chromium CDP regression runner (`scripts/test-regression.mjs`), GitHub Actions CI, and Vercel static edge caching + Blob media redirect.

---

## Architecture Overview

```text
Release-page/
├── index.html                  # Semantic single-page shell & responsive media preloads
├── robots.txt                  # Search crawl directive
├── vercel.json                 # Immutable /assets/* caching & MP4 byte-range redirect
├── moondevs-smoke.mjs          # Unit, DOM integrity, cue, HTTP & standalone smoke tests
├── src/
│   ├── app.js                  # Playback state machine, attemptId cancellation, shortcuts
│   ├── release.js              # Configuration manifest (chapters, credits, ticket, FX)
│   ├── media.js                # Capability detection (local MP4 / official embed fallback)
│   ├── site.js                 # Nav scroll alignment, loader progress, thumbnail preloading
│   ├── atmosphere.js           # Audio FFT + deterministic cue impact synthesizer
│   ├── audio.js                # Web Audio 6-band energy & spectral flux onset detector
│   ├── blood.js                # Pooled margin-protected blood splatter & mist Canvas 2D
│   ├── rain.js                 # Multi-depth Canvas 2D rain particle renderer
│   ├── ticket.js               # Blood Ink ticket hover/tear choreography & paper particles
│   ├── parallax.js             # rAF-smoothed desktop pointer parallax
│   ├── cinematic-cues.js       # Precomputed percussion & bass onset cue table
│   └── styles.css              # Design tokens, typography, layout & responsive media rules
├── assets/                     # Optimized WebP artwork, chapter thumbnails, vector mark
├── scripts/
│   ├── build.mjs               # Asset fingerprinting + JS/CSS minification into dist/
│   ├── serve.mjs               # Local static + HTTP 206 byte-range server + /api/media-status
│   ├── preview-chrome.mjs      # Cross-platform Chrome launcher & server check
│   ├── standalone.mjs          # Self-contained offline HTML exporter
│   ├── test-regression.mjs     # Headless Chromium E2E test suite
│   ├── analyze-audio.mjs       # Offline MP4 onset extractor (FFmpeg + PCM DSP)
│   └── check.mjs               # Syntax verifier across src/ and scripts/
└── docs/
    ├── ARCHITECTURE.md         # Module dependency graph, state machine & preload benchmarks
    ├── PERFORMANCE_REPORT.md   # Lighthouse & cold-cache asset optimization measurements
    ├── MEDIA_PROVENANCE.md     # Asset provenance, clearance boundaries & governance status
    ├── SUBMISSION_REPORT.md    # Audit findings matrix & verification breakdown
    └── screenshots/            # Verified UI screenshots from production builds
```

---

## Local Setup & Commands

Requires **Node.js 22+** (no external packages or `.env` files required to run locally or build).

```sh
# 1. Clone the repository
git clone https://github.com/Hvsr1984/Release-page.git
cd Release-page

# 2. Launch local preview server in Google Chrome
npm run start
# Or start HTTP server only at http://127.0.0.1:4173
npm run dev
```

| Command | Description |
|---|---|
| `npm run lint` | Runs `node --check` syntax verification on all modules in `src/` and `scripts/` |
| `npm run build` | Bundles JS/CSS, minifies, and fingerprints assets into `dist/` |
| `npm run preview` | Serves the built `dist/` bundle locally via Node HTTP byte-range server |
| `npm run preview:check` | Verifies HTML, JS modules, and `/api/media-status` responses cleanly |
| `npm run standalone` | Generates self-contained `dist/Blood-Wood-Preview.html` (handles clean checkouts) |
| `npm test` | Executes `moondevs-smoke.mjs` assertions (cues, IDs, headings, HTTP 206/404, standalone script) |
| `npm run test:regression` | Runs 4 Chromium CDP E2E suites (fallback embed, slow-stream cancellation, `360px` controls, replay & framing) |

### Clean Checkout vs. Local Full-Media Mode

Private high-bitrate video files (`private-media/*.mp4`) are excluded from Git tracking via `.gitignore`.  
When cloning cleanly without local `.mp4` media, [`src/media.js`](src/media.js) detects `/api/media-status` and automatically offers:
- **Official Divo Music YouTube Embed (`Mode C`)** with unsupported local-only FFT/Fit controls cleanly hidden, or
- **Local MP4 File Picker (`Choose local MP4`)** to unlock full Web Audio FFT analysis and Canvas FX offline.

---

## Responsive Framing & Performance Verification

### Responsive & Toolbar-Aware Navigation Framing
- Verified **0 px** preceding-section bleed below the sticky `56 px` header across realistic Chrome usable areas (`1352×618` for `1366×768`, `1424×768` for `1440×900`, `1904×948` for `1920×1080`) as well as `1024×768`, `768×1024`, `430×932`, `390×844`, `375×812`, and `360×800`.
- Credits portrait preserves a prominent **`328 × 437 px`** (`3:4`) editorial aspect ratio on desktop layouts without compressing under Chrome toolbar heights, paired with natural vertical scrolling.

### Live Production Lighthouse & Network Checks (`https://release-page-kappa.vercel.app/`)

> Note: Historical Lighthouse runs (`Performance 99` Desktop / `90` Mobile) were recorded after production bundling and asset optimization (`commit 2ddea99`); `2eb8689` updated CSS spacing exclusively for Credits portrait height restoration without modifying scripts or assets, and was re-verified via Chromium CDP across `1352×618`, `1424×768`, `1904×948`, and `390×844`. Detailed metrics are in [`docs/PERFORMANCE_REPORT.md`](docs/PERFORMANCE_REPORT.md).

- **Desktop Lighthouse (`2ddea99` live):** Performance **99** · Accessibility **100** · Best Practices **100** · SEO **100** · FCP `0.5 s` · LCP `0.5 s` · TBT `70 ms` · CLS `0` (`793 KiB`, `22` requests).
- **Mobile Lighthouse (`2ddea99` live):** Performance **90** · Accessibility **100** · Best Practices **100** · SEO **100** · FCP `2.0 s` · LCP `2.0 s` · TBT `300 ms` · CLS `0` (`513 KiB`, `22` requests).
- **Cold-Cache Fast 3G (`200 KB/s`, `150 ms` RTT):** **10 / 10 runs** preloaded all 4 chapter thumbnails (`640×120` WebP) with `0` console errors and `0` failed asset requests.

---

## Media Attribution & Known Limitations

- **Media Attribution:** Music credits and promotional video belong to Divo Music / Warner Music India and the respective artists (`Sai Abhyankkar`, `Tippu`, `Arun Srinivasan`) and film team (`Rajkumar Periasamy`, `Dhanush`). See [`docs/MEDIA_PROVENANCE.md`](docs/MEDIA_PROVENANCE.md) for the full asset provenance ledger and hosting clearance boundaries (`vercel.json` redirect vs. public showcase use).
- **AI Assistance Disclosure:** Google Antigravity and ChatGPT assisted with architecture refactoring, CDP browser regression automation, WebP optimization, and CSS/performance audits; all shipped behavior, media provenance disclosures, and live tests were verified directly.
- **Known Limitations:** Automated browser and performance checks were conducted on Windows 11 Chromium and Lighthouse CLI (headful + headless + touch/network emulation); physical iOS Safari and Android Chrome devices were not tested directly.

---

## Author

**Harshvardhan** — [GitHub @Hvsr1984](https://github.com/Hvsr1984)
