# Moon Devs Submission & Engineering Report

## 1. Recruiter Self-Evaluation Summary

| Criterion | Implementation Status |
|---|---|
| Working product | Full end-to-end single-page release experience with real MP4 playback, seeking, chapters, lightbox, credits, and standalone offline build. |
| Configuration-driven engine | [`src/release.js`](../src/release.js) centralizes track, chapters, facts, links, and credits; [`src/site.js`](../src/site.js) & [`src/app.js`](../src/app.js) hydrate dynamically; [`scripts/serve.mjs`](../scripts/serve.mjs) serves any `/private-media/*` clip safely. |
| Meaningful audio sync | Combines Web Audio 6-band FFT + spectral flux onset detection ([`src/audio.js`](../src/audio.js)) with precomputed audio onset cues ([`src/cinematic-cues.js`](../src/cinematic-cues.js)) clocked to `video.currentTime`. |
| Performance & cleanup | Zero external runtime dependencies, WebP derivatives (`163 KB` desktop / `82 KB` mobile), capped DPR Canvas 2D rain, paused invisible RAF loops, and `pagehide` resource teardown. |
| Accessibility | Semantic landmarks, skip link, `<dialog>` modal focus trap + `Escape`, keyboard shortcuts (`Space`, `M`, `F`, `1–4`, arrows), and full `prefers-reduced-motion` support. |

## 2. AI-Assisted Development Worklog

1. **Asset & composition audit:** Measured uploaded OM poster (`1024×576`, `384,137` B), mapped negative space around the central character and poster lettering, and generated WebP desktop (`162,942` B) and art-directed portrait (`81,738` B) derivatives via headless Chrome Canvas.
2. **Atmosphere & motion modules:** Implemented [`src/rain.js`](../src/rain.js) (selective Canvas 2D rain for opening, Chapter III *The Storm*, and ending) and [`src/parallax.js`](../src/parallax.js) (fine-pointer rAF lerp parallax).
3. **Editorial & ending choreography:** Integrated staged opening reveal, chapter-specific CSS keyframes (I–IV), poster-backed ending sequence, asymmetric `#release` spread with native `<dialog>` lightbox, and two-column `#credits` layout.
4. **Architecture refactor & dead-code removal:** Removed unused legacy WebGL prototype files (`forest.js`, `geometry.js`, `space.js`), unified time formatting (`formatClock`), added dynamic chapter hydration (`hydrateChapterStrip`), dynamic keyboard shortcuts, and `pagehide` cleanup.
5. **Automated QA & visual verification:** Built a headless Chrome CDP test harness verifying desktop (`1440`, `1024`, `768`) and mobile (`390`, `360`) viewports, reduced motion, missing-media fallback, clipboard sharing, and 16 visual frames; caught and fixed sticky-header bleed-through and mobile opening vertical spacing.

## 3. Actual Browser Testing & Performance Report

- **Checks run locally against `127.0.0.1` preview server in headless Google Chrome:**
  - `npm run lint` (`node scripts/check.mjs`): passed.
  - `npm run build` (`node scripts/build.mjs`): passed.
  - `node scripts/standalone.mjs`: generated `dist/Blood-Wood-Preview.html` (`167,259,973` B).
  - `node moondevs-smoke.mjs`: passed (`chapters: 4`, `credits: 41`, `localClipBytes: 122312565`).
  - **Console / page / network errors:** `0` console errors, `0` uncaught exceptions, `0` failed requests.
  - **Responsive overflow (`scrollWidth <= innerWidth`):** `false` (no overflow) at `360`, `390`, `768`, `1024`, and `1440` CSS pixels.
  - **Measured CLS:** `0.0002` during desktop load and full interaction walkthrough.
  - **Verified interactions:** Staged opening (`forest` → `poster` → `ready`), cursor parallax (`--px: 0.4677`, `--py: -0.3941`), unmuted playback (`duration: 238.29s`), all 4 chapter jumps (`0:00`, `0:40`, `1:50`, `2:20`), selective rain (`true` on opening/Ch III/ending; `false` in Ch I/II/IV), `Fit`/`Fill` toggle, mute toggle, `#artwork-viewer` open + `Escape` close + focus restoration to `#open-artwork`, `12` song + `29` film credits accordion, ending reveal + `#replay` reset, `prefers-reduced-motion: reduce`, share clipboard fallback (`"Timestamp link copied."`), and missing-media recovery UI (`"Select the local Veezha Veera video to continue."`).

## 4. Known Limitations & Future Improvements

- **Video recording deliverable:** 16 real desktop and mobile screenshots were captured; a continuous video screencast was not produced because no local video encoder (`ffmpeg`) is installed on this machine.
- **Standalone `file://` & native fullscreen:** `dist/Blood-Wood-Preview.html` passed script syntax and embedded data URI checks in Node, while interactive playback was tested over `http://127.0.0.1`; OS-level fullscreen (`requestFullscreen`) was verified via feature detection rather than visually in headless Chrome.
- **Future improvements:** Add optional WebVTT captions/lyric cues track (`<track kind="captions">`), pre-warmed chapter thumbnail previews on seek hover, and a build-time WebP optimizer script.

## 5. Media Attribution, Rights & GitHub Readiness

- **Song & film metadata:** Sourced from Divo Music credits for *Veezha Veera* (*OM – Chapter 1: Udhiram – The Blood Wood*).
- **Poster provenance & discrepancy:** `assets/om-poster.jpg` was supplied locally for development; provenance and redistribution rights are unverified. The poster lists *Chapter — Mudhirathum Blood Moon* and `16.10.26` theatrical release, whereas Divo Music single metadata lists *OM – Chapter 1: Udhiram – The Blood Wood*; both are documented transparently without fabrication.
- **Restricted media handling:** `private-media/` and `*.mp4` are excluded from Git via `.gitignore` so copyrighted video is never committed to the public GitHub repository.
- **Deployment status:** No changes from this final refactor have been pushed or deployed without explicit user approval.
