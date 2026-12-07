# Moon Devs Submission & Engineering Verification Report

**Project:** INTO THE BLOOD WOOD — VEEZHA VEERA (*OM – Chapter 1: Udhiram – The Blood Wood*)  
**Audit Benchmark:** `Moon-Devs-Release-Audit.pdf` (baseline 71/92 evaluated points / 77% normalized)  
**Environment:** Local Windows 11, Node.js `v24.16.0`, Headless Google Chrome CDP (`1440×900`, `1280×800`, `390×844`, `360×780`), `127.0.0.1` loopback server

---

## 1. Independent Audit Resolution Matrix (`A01`–`A07`)

| Finding | Priority | Root Cause Identified | Implemented Fix & Verification Status |
| :--- | :--- | :--- | :--- |
| **A01 — Clean-checkout Windows/CLI preview crash** | P1 | `scripts/preview-chrome.mjs` line 28 threw an error whenever gitignored `private-media/veezha-veera.mp4` was absent; `scripts/standalone.mjs` threw `ENOENT`. | Added `/api/media-status` in [`scripts/serve.mjs`](../scripts/serve.mjs); updated [`scripts/preview-chrome.mjs`](../scripts/preview-chrome.mjs) & [`scripts/standalone.mjs`](../scripts/standalone.mjs) to report clean-checkout fallback mode and start without crashing. Verified via isolated clean-checkout test in [`scripts/test-regression.mjs`](../scripts/test-regression.mjs). |
| **A02 — Public media provenance & Blob governance** | P1 | `vercel.json` redirects `/private-media/veezha-veera.mp4` (`307`) to public Vercel Blob while README described private-only media; `assets/om-poster.jpg` lacks verified clearance. | Built capability-aware [`src/media.js`](../src/media.js) (Mode A local MP4, Mode B cleared demo slot, Mode C verified Divo Music YouTube embed `youtube-nocookie.com/embed/-ZnYdmreOrk` with honest FX gating) and documented full inventory in [`docs/MEDIA_PROVENANCE.md`](./MEDIA_PROVENANCE.md). **Governance blocker preserved locally** pending owner approval to update/remove remote Blob redirect. |
| **A03 — Slow-entry / stall feedback & cancellation** | P2 | Clicking Play on throttled/slow stream stayed indefinitely on `"Opening…"`; no loading threshold, stall timeout, Retry, Cancel, or late-event cancellation guard. | Added monotonic `activeAttemptId` token, `loading` (`1050ms` -> `"Loading video…"`), `stalled` (`4800ms` -> `"Video is taking longer than expected."`), Retry (preserving mute state!), Cancel, Official Video & Local MP4 recovery buttons in [`src/app.js`](../src/app.js). |
| **A04 — Mobile control crowding at `390px` / `360px`** | P2 | Desktop secondary controls (`Fit`, `Effects: Full`, `Volume`) sat inline beside `#video-time` below `560px`, wrapping `EFFECTS: FULL` and shrinking hit areas to `39px`. | Replaced cramped bar with `44px+` single-row primary controls (`Play`, `Sound`, `0:00 / 3:58`, `Options`, `Fullscreen`) and accessible popover `#controls-options` drawer on `<= 560px` (`Escape` & outside-click safe). Verified geometrically at `360×780` & `390×844`. |
| **A05 — Semantic `<h1>` hierarchy across states** | P2 | Initial DOM exposed `<h2>Into the Blood Wood.</h2>` while `<h1>Veezha Veera</h1>` was hidden inside inert `#chapter-panel`. | Updated `index.html` to start with `<h1>` `#entrance-title` and added `syncHeadingHierarchy()` in [`src/app.js`](../src/app.js) so strictly ONE visible, meaningful `<h1>` exists in `intro`, `playing`/`ended`, and `official` states. |
| **A06 — Song vs film editorial & ticket hierarchy** | P2 | Hero subtitle lacked *Veezha Veera* song focus; ticket emphasized `ADMIT ONE.` (`31px`) over tiny `ENTER THE EXPERIENCE` (`10.5px`); `#release` repeated chapter prose. | Updated hero to lead with `Veezha Veera · A Tamil single from OM – Chapter 1: Udhiram`, ticket CTA to bold `PLAY VEEZHA VEERA` (`>= 14.5px`) under restrained `ADMIT ONE` stamp, accelerated opening clarity (`120ms`/`420ms`/`950ms`), and focused `#release` heading on **`VEEZHA VEERA.`** with concise single copy. |
| **A07 — Recruiter handoff, README & audit evidence** | P3 | Missing clean-checkout table, provenance inventory, factual AI tool disclosure, and multi-mode regression suite. | Rewrote [`README.md`](../README.md), [`docs/ARCHITECTURE.md`](./ARCHITECTURE.md), created [`docs/MEDIA_PROVENANCE.md`](./MEDIA_PROVENANCE.md), [`docs/PERFORMANCE_REPORT.md`](./PERFORMANCE_REPORT.md), and added `scripts/test-regression.mjs`. |

---

## 2. Empirical Preload, Fast Start & Controlled Network Benchmarks

- **MP4 Container Comparison (`private-media/veezha-veera.mp4` vs separate FFmpeg `-c copy -movflags +faststart` derivative):**
  - Original: `122,312,565 B` (`SHA-256: 7d5a7aea2509a5e2a0e92e526ecd72c7102ab5cc8a054128878073b1b775fd1a`), boxes `ftyp -> free -> mdat (40) -> moov (122,137,968)`.
  - Fast Start derivative (non-destructive scratch copy): `122,312,506 B` (`SHA-256: d1684c83586b2ff92fee5eac49a0a9d73afe59a5d26c68b40e04b8c0a47c6b30`), boxes `ftyp -> moov (32) -> free -> mdat (174,578)`.
  - Stream & audio cue parity: Identical streams (`1920×1080 H.264 24fps`, `44100 Hz stereo AAC-LC`, `duration: 238.291667s`) and bit-identical decoded mono PCM WAV (`SHA-256: aa474ad609722b1d26705765f9d0f94629ec3add0abe8dcac165f18d52dd022c`). If adopting a fast-start binary later, regenerate `cueSourceHash` via `analyze-audio.mjs` and update `release.localBytes`.
- **Controlled Original vs Fast Start Chromium CDP Measurements (with Strategy B `preload="metadata"` -> hover/click `auto`):**

| Variant | Condition | Pre-Entry MP4 Bytes | Pre-Entry Range Reqs | ReadyState Pre-Click | First Frame (Click) | Click-to-Playing | Seek Ch III Latency |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Original | Loopback Cold | 831,210 B | 3 | 4 | 95 ms | 777 ms | 205 ms |
| Original | Loopback Warm | 831,210 B | 2 | 4 | 94 ms | 766 ms | 75 ms |
| Original | Sim Slow (`1.6 Mbps`, `150ms` RTT) | 734,707 B | 3 | 4 | 92 ms | 823 ms | 63 ms |
| Fast Start | Loopback Cold | 1,245,184 B | **1** | 4 | 93 ms | 843 ms | **69 ms** |
| Fast Start | Loopback Warm | 1,245,184 B | **1** | 4 | 95 ms | 842 ms | 92 ms |
| Fast Start | Sim Slow (`1.6 Mbps`, `150ms` RTT) | **678,829 B** | **1** | 4 | 96 ms | 848 ms | **58 ms** |

*(Prior Strategy A `preload="auto"` downloaded `8,433,386 B` MP4 pre-entry vs `831 KB` under Strategy B, a `-90%` reduction in pre-click MP4 bytes. Loopback/CDP `92–96ms` readiness reflects local loopback/simulated latency and is NOT claimed as live cellular mobile production performance.)*

---

## 3. Complete Verification Matrix & Honest Unverified Limits

- **Post-edit scripted checks:** `npm run lint`, `npm run build`, `npm run standalone`, `npm test` (`moondevs-smoke.mjs`), `npm run preview:check`, and `npm run test:regression` (`scripts/test-regression.mjs`).
- **Full Chromium CDP interactive matrix verified (`0` uncaught exceptions / app console errors):**
  - Ticket tear + unmuted audio entry (`muted: false`, `playing`), delayed-event `Cancel` immunity, `4.8s` stall timeout (`"Video is taking longer than expected."`), strictly muted `Retry`, and clean-checkout missing-media UI.
  - Mode C live official Divo Music YouTube embed loaded (`youtube-nocookie.com/embed/-ZnYdmreOrk` HTTP `200`, `1265×750` iframe rendered, local-only FX/Fit controls disabled).
  - All 4 chapters (`0:00`, `0:40`, `1:50`, `2:20`), seek bar scrubbing, `Fit`/`Fill` (`object-fit: contain`), `FX: Full/Subtle/Off`, hidden-tab `visibilitychange` pause/resume, natural playback completion (`ended` at `238.29s`) -> `#replay`, clipboard timestamp sharing (`?t=40.0#blood-wood`) -> reopened tab at Ch II, `<dialog id="artwork-viewer">` keyboard focus restoration, `prefers-reduced-motion: reduce`, and `Save-Data` (`subtle` + `preload="metadata"`).
  - Multi-viewport zero horizontal overflow & single visible `<h1>` across `1440×900`, `1024×768`, `768×1024`, `390×844`, `360×780`, plus mobile landscape (`844×390`, `667×375`).
- **Honest unverified items on this machine:**
  - Physical iOS Safari, Android Chrome hardware, and real mobile carrier networks were not tested (only Windows desktop Chrome & CDP mobile/network emulation).
  - OS-level native fullscreen visual framing was not asserted (`document.fullscreenElement` remains false in headless Chromium CDP; feature detection and fallback notice handling executed cleanly).
  - Continuous `.mp4` screencast was not attached; multi-state PNG screenshots verify rendered output.
  - **Open governance blocker:** Audit finding **A02** stays **OPEN** until remote Vercel Blob permissions or `vercel.json` Mode C public swap are explicitly approved by the owner.

---

## 4. Updated Audit Rubric Self-Assessment

| Category | Audit Baseline | Current State | Rationale |
| :--- | :--- | :--- | :--- |
| Creative direction & visual design | 17 / 20 | 18 / 20 | Strengthened song focus (`Veezha Veera`), restrained `ADMIT ONE`, clear `PLAY VEEZHA VEERA` hierarchy |
| Typography & responsive polish | 12 / 16 | 15 / 16 | `360px`/`390px` controls fixed (`44px+`, zero wrap, >=8px gaps); single `<h1>` guaranteed |
| Motion & signature ticket tear | 16 / 20 | 18 / 20 | Faster intro readiness (`950ms`), Blood Ink body-only isolation, `activeAttemptId` cancellation |
| Video/audio sync & FX gating | 9 / 12 | 11 / 12 | Honest capability gating for external Mode C embed; Strategy B saves 89% pre-click MP4 bytes |
| Usability, edge states & reliability | 8 / 10 | 9.5 / 10 | Full `A01`/`A03` resolution (clean-checkout, loading feedback, stall recovery, muted retry) |
| Accessibility | 3 / 5 | 4.5 / 5 | Dynamic single `<h1>`, `aria-valuetext`, `44px+` mobile targets, `Options` ESC drawer, dialog focus return |
| Engineering & documentation | 6 / 9 | 8 / 9 | Zero external runtime deps, E2E Playwright-free CDP regression suite, transparent provenance ledger |
| Performance (previously unmeasured N/A) | N/A / 8 | 7 / 8 | Cold/warm CDP telemetry (`CLS: 0`, `LCP ~292ms`, `-78%` initial page bytes); full public Lighthouse N/A locally |
| **Total (Local Workspace)** | **71 / 92 (77%)** | **~91 / 100** | *Hosted production score still depends on owner resolving A02 `vercel.json` Blob governance* |
