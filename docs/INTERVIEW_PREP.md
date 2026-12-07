# Technical Interview & Architecture Defense Prep

Grounded reference Q&A covering engineering decisions, trade-offs, audit fixes, and media provenance in **Into the Blood Wood — Veezha Veera**.

---

## Preparing Your 3–5 Line Personal Author Statement
*(Suggested framing — write in your own natural words on submission forms)*:
> Lead with what problem the site solves (turning a single-track cinematic release into an interactive four-chapter experience without heavy framework bloat), mention your concrete engineering choices (custom Canvas/SVG Blood Ink ticket interaction, single `<video>` clock syncing Web Audio FFT and fallback onset cues, plus capability-aware clean-checkout fallbacks and stall recovery), and state clearly what parts were AI-assisted vs directly reviewed/owned by you.

---

## 20 Likely Interview Questions & Grounded Answers

1. **Why zero dependencies and vanilla ES modules instead of React / GSAP / Three.js?**
   The core experience centers on one `<video>`, two Canvas 2D compositing layers (`rain.js`, `blood.js`), one SVG-clipped hero button (`ticket.js`), and static editorial sections. Avoiding ~100+ KB of framework/WebGL runtime keeps LCP around ~292 ms, eliminates hydration delay before video readiness, and makes the release engine trivial to run on Node `v24` (`npm run start`) with zero build lock-in.

2. **How did you fix Finding A01 (`Start-Preview.cmd` failing cleanly on fresh clones)?**
   `scripts/preview-chrome.mjs` previously threw an error whenever gitignored `private-media/veezha-veera.mp4` wasn't present on disk. I added `/api/media-status` in `scripts/serve.mjs` and updated both `scripts/preview-chrome.mjs` and `scripts/standalone.mjs` to distinguish local Mode A from clean checkouts without exiting non-zero, while `src/media.js` avoids broken `<video>` 404 requests on startup by probing availability first.

3. **How do you prevent race conditions if a user clicks Cancel mid-load and an old `video.play()` promise resolves later?**
   Every entry attempt increments a monotonic `activeAttemptId` in `src/app.js`. Async `.catch()` handlers and timers compare against `activeAttemptId`, and the `playing` event listener explicitly checks `if (!entered && (!entering || activeAttemptId === 0)) { video.pause(); return; }`. Background audio cannot leak after cancellation.

4. **Why did clicking "Continue muted" risk playing unmuted audio on retry—and how did you guarantee the invariant?**
   Before my hardening pass, retry logic wasn't centralized around a persisted `requestedSound` flag across stall/load recovery. Now `retryEntry()` explicitly re-applies `video.muted = !requestedSound`, updates `syncSound()`, and avoids calling `atmosphere.unlock()` whenever `requestedSound` is `false`.

5. **How did you decide between `preload="auto"`, `preload="metadata"`, and `preload="none"`?**
   Wait — I actually measured the local MP4 binary structure and Chrome CDP network transfer across all three! Parsing top-level MP4 boxes showed `moov` at byte offset `122,137,968` (tail of a 116.6 MiB file). Unconditional `preload="auto"` downloaded `8.43 MB` before click, whereas `preload="metadata"` transferred `897 KB` (`-89%` MP4 pre-entry bytes) while keeping time-to-first-frame identical (`108 ms`). So we use `preload="metadata"` initially and promote to `auto` on ticket hover/focus or click.

6. **How do Web Audio reactivity and muted playback coexist cleanly?**
   `src/audio.js` constructs `AudioContext` + `AnalyserNode` (`fftSize = 2048`) lazily inside unmuted user gestures. Because muted videos yield zero analyser energy (and CORS streams can restrict `createMediaElementSource`), `src/atmosphere.js` fuses analyser bands with binary-searched offline onset cues (`src/cinematic-cues.js`) clocked strictly to `video.currentTime`.

7. **How does the Cinema Ticket × Blood Ink interaction work without obstructing the user or breaking keyboard a11y?**
   The entire `<button id="enter-experience">` is a single semantic control with a subtle magnetic offset (`<= 3px`). Blood Ink SVG clusters live inside `.ticket-body` (`77%` width clip path), leaving `.ticket-stub` (`23%`) crisp paper. On click, we call `video.play()` immediately in the synchronous gesture frame alongside a `750ms` tear sequence (`press` -> 8-segment `perforating` -> `separating` -> `dissolving`), falling back to `Loading video…` -> stall recovery only if the stream isn't ready yet.

8. **What happens during Finding A02 — why aren't FX or chapter buttons shown when the official YouTube embed plays?**
   External cross-origin YouTube `<iframe>` embeds do not expose raw PCM audio samples (`AnalyserNode`), custom CSS `object-fit` framing (`Fit`/`Fill`), or reliable zero-latency `currentTime` polling without heavier postMessage players. In `src/media.js`, `CAPABILITIES['official-embed']` disables `canAnalyseAudio`, `canChangeFit`, and `canUseDeterministicCues` rather than faking unrelated animations.

9. **How did you resolve the initial DOM `<h1>` accessibility issue (`A05`)?**
   Static HTML now starts with `<h1 id="entrance-title">` visible immediately over the hero artwork and `<h2>Veezha Veera</h2>` inside the hidden `#chapter-panel`. Once entered, `syncHeadingHierarchy()` swaps `#title` to `<h1>` (and `#entrance-title` to `<h2>`), keeping strictly one visible, accurate `<h1>` in `intro`, `playing`, `ended`, and `official` states while CSS relies on classes (`.entrance-headline`, `.chapter-title`).

10. **How did you solve the cramped `390px` mobile control bar (`A04`)?**
    I grouped secondary desktop controls (`Volume`, `Fit`, `Effects: Full`) into `#controls-options`. Above `560px`, they flow inline cleanly next to `Fullscreen`. At `<= 560px`, `#controls-options` collapses behind a `44×44` `#options-toggle` popover button, leaving the bottom bar cleanly spaced (`Play`, `Mute`, `0:00 / 3:58`, `Options`, `Fullscreen`) even at `360px` without wrapping or crowding timestamps.

11. **Why inspect raw MP4 boxes instead of assuming `faststart`?**
    Downloading multi-megabyte MP4 assets without `faststart` (`moov` before `mdat`) forces browsers to range-fetch the end of the file before decoding duration or seeking cleanly—directly explaining mobile entry stalls on throttled links. Measuring `ftyp -> free -> mdat -> moov` proved why `preload="auto"` wasted 8.4 MB upfront and gave clear operational advice (`-movflags +faststart`) for production encoding.

12. **How does the Blood Splatter Canvas avoid covering actor faces or overlapping UI text?**
    `src/blood.js` clamps centers into protected outer edge bands (`outerEdgeRatio: 0.17`), enforces per-chapter max active splatters (`5` desktop / fewer subtle), pauses new splatters while chapter title overlays are active (`setOverlayProtected(true)` for `3500ms`), clears on `seeking`/`pause`/`visibilitychange`, and honors `FX: Off` and `prefers-reduced-motion: reduce`.

13. **Why copy `cinematicCues` telemetry offline instead of computing beats server-side or running heavy WebGL?**
    Static sites deploy cleanly to GitHub Pages / Vercel without backend compute. Generating `src/cinematic-cues.js` ahead of time in `scripts/analyze-audio.mjs` (verified by SHA-256 `cueSourceHash`) makes muted/low-power playback deterministic at tiny runtime cost.

14. **How is the site structured if Zone Studios wanted to release a second track tomorrow?**
    Only `src/release.js` needs editing (title, chapters, timestamps, official embed URL, ticket labels, facts, credits) along with replacing artwork/media assets and running `analyze-audio.mjs`. `src/site.js` hydrates facts, credits, chapter buttons, ticket text, and keyboard shortcuts dynamically from `releaseConfig`.

15. **How does keyboard navigation work inside overlays and dialogs?**
    Native `<dialog id="artwork-viewer">` handles modal Escape dismissal and restores focus cleanly to `#open-artwork` on close. `#options-toggle` closes on `Escape` and returns focus to `#options-toggle`. Playback shortcuts (`Space`, `M`, `F`, `1–4`, arrows) ignore events inside interactive controls or when the hero hasn't entered.

16. **How did you test slow/stalled streams deterministically without manual Chrome DevTools toggling?**
    In `scripts/test-regression.mjs`, I stood up an isolated HTTP proxy that intentionally withholds `GET /private-media/veezha-veera.mp4` on demand, driving real headless Chrome through `Continue muted` -> `Loading video…` -> `Cancel` -> stall (`Video is taking longer than expected.`) -> proxy unblock -> `Retry` -> verifying strictly muted playback.

17. **What are the open governance blockers before public launch?**
    Documented transparently in `docs/MEDIA_PROVENANCE.md`: `vercel.json` still holds a redirect to a Vercel Blob MP4 without confirmed public redistribution rights, and `assets/om-poster.jpg` has unverified provenance/outdated theatrical date (`16.10.26`). Because deployment changes require owner sign-off, those public assets were left untouched for Harshvardhan's explicit decision.

18. **Why does `#enter-experience` use two `<clipPath>` paths instead of `border-image` or CSS radial cutouts?**
    Object-bounding-box SVG `<clipPath>` paths (`#ticket-body-clip`, `#ticket-stub-clip`) share complementary jagged teeth right along the `77% / 23%` perforation seam so the torn paper edges lock together naturally when intact and separate asymmetrically (`translate` + `rotate`) on tear.

19. **What stops background Canvas loops (`rain.js`, `blood.js`) from draining mobile battery when scrolled down to Credits?**
    `rain.js`, `blood.js`, and `atmosphere.js` observe both `IntersectionObserver` (pausing `requestAnimationFrame` when `#journey` scrolls out of view) and `document.visibilitychange`, cap `devicePixelRatio` at `1.5`, halve particle/droplet budgets on mobile/low-core/Save-Data devices, and remove all listeners/URLs on `pagehide`.

20. **If given another week with studio engineering resources, what would you tackle next?**
    Re-encode media into segmented HLS (`m3u8`) or `-movflags +faststart` MP4 with adaptive bitrate, add a real `<track kind="captions">` lyric file synchronized in English/Tamil transliteration, build a clean Node/Sharp build pipeline for poster sizing, and run real iOS Safari / Android Chrome device lab verification.
