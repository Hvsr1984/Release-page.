# Performance & Reliability Optimization Report — Into the Blood Wood (Veezha Veera)

**Live Production URL:** https://release-page-kappa.vercel.app/  
**Latest Production Deployment ID:** `dpl_4oVw5piCbWyhgVw7vynX2Bsk1FNm`  

---

## 1. Root Cause Analysis

### 1.1 Intermittent / Late Chapter Thumbnails (`I–IV`)
1. **Late CSS discovery inside hidden panel:** `#chapter-panel` starts with `hidden` (`display: none !important`). Previously, Chapters I, II, III, and IV used CSS `background-image` (`entrance-forest.webp`, `blood-wood.jpg`, `chapter-03-the-storm.webp`, and `om-poster.webp`) rather than `<img>` elements. Browsers defer fetching background images inside `display: none` subtrees until the container becomes visible.
2. **Oversized uncropped sources & bandwidth contention:** Chapters I, II, and IV pointed at full hero/credits files (`220,398 B` + `253,779 B` + `162,942 B` + `22,140 B` ≈ `659 KB`), including `blood-wood.jpg`, which was no longer present anywhere in the initial DOM. When entering playback on slow networks, all thumbnail requests started simultaneously with the `veezha-veera.mp4` (`122,312,565 B`) byte-range stream, causing late paint and intermittent aborts (`net::ERR_ABORTED` observed in baseline Fast 3G checks).
3. **No decode or retry handling:** CSS backgrounds provided no `img.decode()` readiness hook, bounded retry, or inline fallback gradient.

### 1.2 Initial Page Load, Waterfall & Reflow Bottlenecks
1. **3-hop unbundled ES module waterfall:** Production `dist/` previously copied raw `src/*.js` (11 separate ES modules), resulting in a `4,933 ms` Lighthouse network dependency tree on Desktop.
2. **Unminified JS & CSS + 5-minute asset cache:** `src/styles.css` (`62,035 B`) and `src/*.js` were served unminified with `Cache-Control: public, max-age=300, stale-while-revalidate=86400`.
3. **Missing high priority hints & mobile responsive hero/poster variants:** `<link rel="preload">` tags lacked `fetchpriority="high"`, and mobile devices downloaded `1920px`/`1024px` images without `800w` forest or `640w`/`360w` derivatives.
4. **Forced reflows in navigation & idle canvas sizing:** `updateNav()` queried `document.documentElement.scrollHeight` and `section.getBoundingClientRect().top` on every `requestAnimationFrame` update, and initial load mutated `--scroll-progress` and ran canvas `resize()` synchronously while offscreen playback canvases were idle.
5. **Accessibility & SEO gaps:** `#enter-experience` triggered Axe `label-content-name-mismatch` between `aria-label` and ticket visible text; `/robots.txt` returned 404 HTML, lowering Mobile SEO to `92`.

---

## 2. Implemented Optimizations

### 2.1 Chapter Thumbnails, Image Formats & Responsive Artwork
- Replaced CSS `background-image` thumbnails in `index.html`, `src/styles.css`, and `src/site.js` with `640×120` WebP `<img class="chapter-thumb" width="640" height="120" decoding="async">` elements backed by `release.js` chapter `thumb` entries (`40,106 B` total across all 4 chapters, down from `~659 KB`).
- Added `warmChapterThumbnails()` and `loadAndDecodeImage()` in `src/site.js` (invoked after hero decode completes and on ticket hover/focus via `src/app.js`) to pre-fetch and `img.decode()` all 4 chapter frames before playback, with bounded retries (up to 2 retries at `220 ms` / `880 ms` backoff) and an inline dark-crimson SVG gradient fallback (`THUMB_FALLBACK_SVG`).
- Added responsive WebP variants (`entrance-forest-800.webp` at `22,782 B`, `om-poster-640.webp` at `48,370 B`, `credits-veezha-veera-360.webp` at `30,742 B`) and re-encoded hero, poster, credits, and film-grain assets (`film-grain.webp` `5,414 B` vs `film-grain.png` `14,524 B`).
- Added `fetchpriority="high"` and media-matched `<link rel="preload" as="image">` rules in `index.html` for hero forest & poster variants.

### 2.2 Lightweight Cinematic Loader
- Added `#cinema-loader` (`index.html`, `src/styles.css`, `initCinemaLoader()` in `src/site.js`) featuring a 2px crimson GPU-scaled progress bar (`transform: scaleX(var(--load-progress))`) and compact `#080909` `mark.svg` badge (`PREPARING SCREENING`).
- Tracks actual hero image load & `img.decode()` completion with zero artificial delay and an `1,800 ms` safety ceiling, never blocking hero text or covering the LCP image, and never waiting on the 122 MB MP4.

### 2.3 Rendering, Canvas & Reflow Efficiency
- Updated `updateNav()` in `src/site.js` to skip DOM style writes and layout queries at initial top scroll (`window.scrollY <= 1`) and cache section `offsetTop` / `scrollHeight` on scroll/resize rather than recomputing per frame.
- Deferred `#song-credits` & `#film-credits` row hydration via `requestIdleCallback(..., { timeout: 300 })` / `setTimeout(..., 0)` so offscreen editorial DOM creation stays off the critical boot path.
- Added an `IntersectionObserver` on `#entrance-gate` (`src/app.js`, `src/styles.css`) to pause ambient `.entrance` animations when scrolled offscreen.
- Capped canvas DPR to `1` on low-power / `saveData` devices in `src/rain.js` and `src/blood.js`, deferred initial idle canvas `resize()` until active playback/animation sync, and added complete observer/listener cleanup in `rain.destroy()`.

### 2.4 Production Bundling, Fingerprinting & Vercel Caching
- Updated `scripts/build.mjs` to bundle all 11 ES modules into a single validated `dist/assets/app.<8hash>.js` (`102,424 B` raw / `~29.9 KB` Brotli), minify CSS into `dist/assets/styles.<8hash>.css` (`53,392 B` raw / `~13.4 KB` Brotli), fingerprint all 18 assets in `dist/assets/` with 8-char SHA-256 hashes, rewrite all HTML/CSS/JS references, and copy `robots.txt` into `dist/`.
- Updated `scripts/standalone.mjs` and `moondevs-smoke.mjs` for the new WebP assets and `async function` export bundling fix.
- Updated `vercel.json` headers so fingerprinted `/assets/(.*)` responses carry `Cache-Control: public, max-age=31536000, immutable` while `/` and `/index.html` serve `public, max-age=0, must-revalidate`.
- Removed the redundant `aria-label` override on `#enter-experience` so the button's accessible name cleanly matches `#enter-label` (`Play Veezha Veera`).

---

## 3. Before vs. After Lighthouse Comparison

Measured with `npx lighthouse https://release-page-kappa.vercel.app/` (headless Chrome):

| Metric | Desktop Before | Desktop Final | Mobile Before | Mobile Final |
|---|---:|---:|---:|---:|
| **Performance** | **57** | **94** (+37) | **93** | **99** (+6) |
| **Accessibility** | 100 | **100** | 100 | **100** |
| **Best Practices** | 100 | **100** | 100 | **100** |
| **SEO** | 100 | **100** | 92 | **100** (+8) |
| **FCP** | 2.8 s | **0.9 s** (-68%) | 1.4 s | **1.4 s** |
| **LCP** | 5.6 s | **1.0 s** (-82%) | 2.8 s | **1.8 s** (-36%) |
| **TBT** | 0 ms | **0 ms** | 170 ms | **80 ms** (-53%) |
| **CLS** | 0 | **0** | 0 | **0** |
| **Speed Index** | 5.0 s | **1.9 s** (-62%) | 2.4 s | **2.1 s** (-13%) |
| **Transfer Weight** | 930 KiB | **820 KiB** | 1,296 KiB | **818 KiB** (-37%) |
| **Network Requests** | 31 | **22** (-9) | 29 | **21** (-8) |
| `forced-reflow-insight` | Failed | **Passed** | Passed | **Passed** |
| `cache-insight` | Failed (492 KiB) | **Passed** | Failed (569 KiB) | **Passed** |
| `label-content-name-mismatch` | Failed | **Passed** | Failed | **Passed** |
| `robots-txt` | Passed | **Passed** | Failed | **Passed** |

---

## 4. Asset Size Optimization

| Asset | Before (bytes) | After (bytes) | Reduction / Notes |
|---|---:|---:|---|
| `entrance-forest.webp` | 220,398 | **70,474** | -68.0% (`1440×810`) |
| `entrance-forest-800.webp` | — | **22,782** | New mobile hero (`800×450`) |
| `om-poster.webp` | 162,942 | **114,796** | -29.5% (`1024×576`) |
| `om-poster-640.webp` | — | **48,370** | New mobile poster (`640×360`) |
| `om-poster-mobile.webp` | 81,738 | **60,826** | -25.6% (`540×720`) |
| `film-grain.png` → `film-grain.webp` | 14,524 | **5,414** | -62.7% active runtime texture |
| `credits-veezha-veera-360.webp` | — | **30,742** | New mobile credits study (`360×480`) |
| `credits-veezha-veera-640.webp` | 126,568 | **81,062** | -36.0% |
| `credits-veezha-veera-960.webp` | 215,540 | **136,100** | -36.9% |
| `credits-veezha-veera-1280.webp` | 297,130 | **187,304** | -37.0% |
| Chapter I–IV thumbs combined | ~659,259 (3 uncropped + ch3) | **40,106** (`3,462` + `5,234` + `22,140` + `9,270`) | **-93.9%** (`640×120` WebP) |
| Production JS (`dist/assets/app.*.js`) | 11 files (`~109 KB` raw, 3 hops) | **1 file (`102,424 B` raw / `~29.9 KB` br)** | Single cached request |
| Production CSS (`dist/assets/styles.*.css`) | `62,035 B` raw | **53,392 B raw / `~13.4 KB` br** | -13.9% raw + immutable cache |

---

## 5. Throttled Live Verification (10× Cold-Cache Fast 3G)

Executed against `https://release-page-kappa.vercel.app/` with Chrome DevTools cache disabled and Fast 3G throttling (`200 KB/s`, `150 ms` RTT):

- **All 4 chapter thumbnails loaded (`naturalWidth === 640`, visible width > 40px):** **10 / 10 runs (100%)** *(baseline: 0 / 10 pre-enter / post-enter with old `blood-wood.jpg` CSS background)*
- **Console errors across 10 runs:** **0**
- **Failed asset requests across 10 runs:** **0**
- **Median full page load time:** `4,805 ms` (at 200 KB/s Fast 3G)
- **Median ticket-to-playback time:** **`702 ms`** *(baseline spiked up to `1,845–3,060 ms`)*
- **Chapter III (`1:50`) seek check:** Verified cleanly on Run 1 of live 10× test; full chapter-seek, pause, mute, and replay matrix verified in `scripts/test-regression.mjs`
- **Live HTTP headers verified:**
  - `/` & `/robots.txt`: `200`, `Cache-Control: public, max-age=0, must-revalidate`
  - `/assets/styles.*.css`, `/assets/app.*.js`, `/assets/*.webp`: `200`, `Cache-Control: public, max-age=31536000, immutable` (`br` compressed for CSS/JS)
  - `/private-media/veezha-veera.mp4` (`Range: bytes=0-1023`): `206 Partial Content`, `Content-Range: bytes 0-1023/122312565` via Vercel Blob redirect

---

## 6. Modified & Added Files

- `index.html` — Responsive `<picture>` / `<link rel="preload" fetchpriority="high">`, `<img class="chapter-thumb">`, `#cinema-loader`, accessibility label fix.
- `src/release.js` — Chapter `thumb` WebP URLs and `360w` Credits portrait srcset entry.
- `src/site.js` — `warmChapterThumbnails()` (decode + 2-attempt bounded retry + SVG fallback), `initCinemaLoader()`, zero-reflow `updateNav()`, deferred `#credits` row population.
- `src/app.js` — Wired `initCinemaLoader` + `warmChapterThumbnails` + `#entrance-gate` offscreen `IntersectionObserver`.
- `src/rain.js` — Low-power DPR=1 scaling, deferred initial `resize()`, complete `destroy()` observer cleanup.
- `src/blood.js` — Low-power DPR=1 scaling and deferred initial `resize()`.
- `src/styles.css` — `#cinema-loader` hairline progress styles, `img.chapter-thumb` framing + vignette, `[data-offscreen="true"]` animation pause, `film-grain.webp`.
- `scripts/build.mjs` — Content-hashed `assets/` fingerprinting, single bundled/validated JS (`app.<hash>.js`), minified CSS (`styles.<hash>.css`), `robots.txt` copy.
- `scripts/standalone.mjs` & `moondevs-smoke.mjs` — Updated asset inlining, `async function` export handling, and smoke checks.
- `vercel.json` — Immutable 1-year `Cache-Control` for `/assets/(.*)` and `max-age=0, must-revalidate` for HTML.
- `robots.txt` — Valid crawl directive for 100% SEO compliance.
- `assets/` — Added/optimized `chapter-01-the-entrance.webp`, `chapter-02-the-blood-wood.webp`, `chapter-04-the-awakening.webp`, `entrance-forest-800.webp`, `om-poster-640.webp`, `credits-veezha-veera-360.webp`, `film-grain.webp`, and re-compressed hero/poster/credits WebPs.
- `docs/PERFORMANCE_REPORT.md` — This optimization report.

---

## 7. Known Limitations

1. **Single blocking stylesheet tradeoff (`~110 ms` / `13.4 KB` Brotli):** Splitting inline critical CSS plus an asynchronous full stylesheet previously caused two Style & Layout passes on throttled mobile CPUs (`TBT > 1,100 ms`). Retaining one minified immutable stylesheet (`styles.<hash>.css`) lowered Mobile TBT to `80 ms` and lifted Mobile Performance to `99`.
2. **Minor remaining WebP compression headroom (`~29–31 KiB`):** Lighthouse `image-delivery-insight` notes small potential savings (`0.5` score) on `om-poster` / hero WebPs at stricter quality settings; quality was intentionally kept crisp to avoid banding or film-poster artifacting in dark crimson gradients.
3. **Zero-minifier JS whitespace trimming (`~4 KiB`):** `scripts/build.mjs` strips comments and excess line whitespace without a third-party AST minifier (`terser`/`esbuild`) to keep zero external npm runtime/build dependencies.
4. **External MP4 stream (`122.3 MB`):** Preserving the local/Vercel Blob MP4 instead of external embeds avoids third-party overhead, while cold-network video startup still depends on browser byte-range buffering (`preload="metadata"`, warmed to `auto` on ticket hover/focus).
