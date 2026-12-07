# Media Provenance, Licensing & Hosting Governance

> **Notice:** This document provides an exact technical inventory and honest provenance status for every audio, video, and visual asset used in **INTO THE BLOOD WOOD — VEEZHA VEERA**. No remote assets or production deployments were modified when updating this repository; public hosting governance items below remain blocked on explicit rights clearance and owner approval.

---

## 1. Exhaustive Asset Inventory

| Asset / Reference | Location | Format & Dimensions / Length | Size | Provenance & Verification Status | Public Redistribution Clearance |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Original lyrical video MP4** | `private-media/veezha-veera.mp4` (gitignored locally) | MP4 (`H.264`/AAC inferred; `ftyp` + tail `moov`, 238.292s) | 122,312,565 B (~116.65 MiB) | User-supplied local file (`SHA-256: 7d5a7aea2509a5e2a0e92e526ecd72c7102ab5cc8a054128878073b1b775fd1a`). Exact song **Veezha Veera** matching Divo Music credits. | **Unverified / Not cleared for public redistribution** |
| **Remote MP4 Blob redirect** | `vercel.json` -> `https://pcha0nrdwhk9xzd8.public.blob.vercel-storage.com/veezha-veera.mp4` | HTTP `307` redirect on `/private-media/veezha-veera.mp4` | External Blob | Previously configured for live Vercel demo (`https://release-page-kappa.vercel.app/`). **Finding A02:** Conflicts with private-only local documentation and lacks public distribution license. | **Pending owner decision / takedown or rights swap** |
| **OM promotional poster (JPEG)** | `assets/om-poster.jpg` | JPEG, 1024 × 576 | 384,137 B | Locally supplied promotional artwork depicting *OM* poster art (includes third-party production/partner marks and outdated theatrical date `16.10.26`). **Authenticity unverified.** | **Unverified** — retained only for concept review with explicit caption disclaimer |
| **OM promotional poster (WebP desktop)** | `assets/om-poster.webp` | WebP, 1024 × 576 | 162,942 B | Local responsive encode derived from `assets/om-poster.jpg`. | Same as `assets/om-poster.jpg` |
| **OM promotional poster (WebP mobile)** | `assets/om-poster-mobile.webp` | WebP, 540 × 720 (portrait crop) | 81,738 B | Local portrait-framed crop derived from `assets/om-poster.jpg` for narrow mobile hero composition. | Same as `assets/om-poster.jpg` |
| **Entrance forest backdrop** | `assets/entrance-forest.webp` | WebP, 1920 × 1080 | 220,398 B | Workspace atmospheric forest background asset used in opening fog/layer reveal. | Workspace-supplied concept asset (no third-party artist credit provided) |
| **Blood Wood monolith artwork (public fallback)** | `assets/blood-wood.jpg` | JPEG, 1672 × 941 | 253,779 B | Workspace concept plate displayed in `#credits` static markup and public/clean-checkout fallback. | Workspace-supplied concept asset |
| **Veezha Veera poster (AI-assisted reference)** | `private-media/credits-veezha-veera-reference.jpg` (gitignored locally) | JPEG, 768 × 1024 | 509,797 B | User-supplied AI-assisted reinterpretation of promotional character artwork; contains outdated timing (`6:30 PM TODAY`), dates (`20.11.26`), credits, and third-party marks. Kept separately for local reference only. | **Unverified / Not cleared for public redistribution** |
| **Credits portrait study (local archival master)** | `private-media/credits-veezha-veera-master.webp` (gitignored locally) | WebP, 1280 × 1600 (cropped `[124..644, 0..650]` from `768 × 1024`) | 418,580 B | 4:5 portrait crop with `2ND SINGLE`, `6:30 PM TODAY`, bottom release dates, and logos removed/cropped; balanced crimson/charcoal grading + subtle vignette & film grain. Upscaled for display sharpness only (not a source-detail restoration). | **Unverified / Local preview only** |
| **Credits portrait study (responsive WebP derivatives)** | `assets/credits-veezha-veera-360.webp`, `-640.webp`, `-960.webp`, `-1280.webp` | WebP (`360×480`, `640×853`, `960×1280`, `1280×1707`) | 30,742 B / 81,062 B / 136,100 B / 187,304 B | Direct `3:4` responsive WebP derivatives from the user-supplied Veezha Veera poster placed in `#credits` static markup (`index.html`), replacing `blood-wood.jpg` visually while keeping `blood-wood.jpg` on disk and wired as error fallback. | **Unverified** — user-approved Vercel demo; commercial rights not independently cleared |
| **Chapter III Storm contact frame** | `assets/chapter-03-the-storm.webp` | WebP, 640 × 120 (graded/cropped from user-supplied `1024 × 682`, `473,286 B` storm forest JPEG) | 22,140 B | Wide letterbox crop of user-supplied storm forest photograph graded toward tempered cool slate/silver rain with crisp tree silhouettes and restrained oxblood lower-edge accents. | **Unverified** — user-supplied development asset; public redistribution rights not independently verified |
| **Film grain tile** | `assets/film-grain.webp` | WebP | 5,414 B | Seamless subtle noise texture used across entrance atmosphere and cinema ticket paper grain (re-encoded from PNG). | Locally generated / repository UI texture |
| **Brand emblem** | `assets/mark.svg` | SVG vector | 196 B | Original minimalist geometric monogram created for Into the Blood Wood. | Original project asset |
| **Official YouTube lyrical video** | `https://www.youtube.com/watch?v=-ZnYdmreOrk` (`youtube-nocookie.com/embed/-ZnYdmreOrk`) | External YouTube oEmbed verified (`Veezha Veera Lyrical (Tamil) \| OM \| ...`) | External stream | Verified official **Divo Music** channel release (`https://www.youtube.com/@divomusicofficial`) checked via YouTube oEmbed API. | **Publicly streamable via official YouTube embed/link** |
| **Apple Music single link** | `https://music.apple.com/us/album/veezha-veera-from-om-chapter-1-udhiram-the-blood-wood/6824473544` | External store link | — | Official Apple Music listing for *Veezha Veera* (Single released `19 October 2026`). | Official external outbound link |
| **Divo Music Instagram** | `https://www.instagram.com/divomusicofficial/` | External profile link | — | Official record label social profile cited in footer. | Official external outbound link |

---

## 2. Addressing Audit Finding A02 (Provenance & Hosting Governance)

### What the audit uncovered
1. `vercel.json` redirects `/private-media/veezha-veera.mp4` (`HTTP 307`) to a public Vercel Blob URL (`https://pcha0nrdwhk9xzd8.public.blob.vercel-storage.com/veezha-veera.mp4`), while earlier documentation described `private-media/` as purely private and local-only.
2. `assets/om-poster.jpg` (and its derived WebP files) is user-supplied artwork whose authenticity and public redistribution rights have not been verified, yet it also contains embedded production/partner marks and an outdated theatrical release date (`16.10.26`).

### What this codebase enforces today
1. **Capability-aware media resolution (`src/media.js`)**:
   - **Mode A (`local-direct`)**: Active automatically when `private-media/veezha-veera.mp4` exists locally or when the reviewer chooses a local `.mp4` file via the integrated file picker. Unlocks Web Audio FFT analysis, deterministic chapter cues (`src/cinematic-cues.js`), pooled blood splatter synthesis (`src/blood.js`), custom seek/volume controls, and `Fit`/`Fill` toggle.
   - **Mode B (`rights-cleared-demo`)**: Configuration slot (`release.publicMediaPath`) reserved for a rights-cleared public demo video when supplied by the label/studio. Currently `null` so no unverified demo file is fabricated.
   - **Mode C (`official-embed`)**: Clean-checkout and fallback mode routing directly to Divo Music's verified official YouTube embed (`youtube-nocookie.com/embed/-ZnYdmreOrk`). Unsupported features (`Fit`/`Fill`, `Visual effects`, chapter auto-sync, Web Audio FFT) are **honestly disabled and hidden** rather than simulated over an external iframe.
2. **Honest visible labeling on artwork**:
   - Both `#release` and the `#artwork-viewer` modal explicitly display: *"Supplied promotional artwork · OM. Artwork contains an earlier release date. Authenticity unverified."*
   - Footer clearly identifies the page as an unofficial concept release showcase not affiliated with the film producers, artists, or music label.

---

## 3. Recommended Production Actions Requiring Owner Approval

Because live deployment, Vercel Blob storage management, and GitHub pushes remain gated until explicit user approval:

1. **Public Video Delivery on Vercel:** Decide between:
   - *(Safest)* Removing the unverified `.mp4` redirect from `vercel.json`, deleting the public Vercel Blob object, and defaulting the live hosted site cleanly to **Mode C (Official Divo Music YouTube Embed)** plus optional **Choose local MP4** for offline full-FX review; **OR**
   - Replacing the Vercel Blob object with a **rights-cleared teaser/demo video** (configured via `release.publicMediaPath` in `src/release.js`).
2. **Poster & Credits Artwork:** Either obtain written clearance for `assets/om-poster.jpg` and the AI-assisted `Veezha Veera` poster derivatives (`assets/credits-veezha-veera-*.webp`, deployed to Vercel demo per owner approval with `assets/blood-wood.jpg` missing-file fallback), or swap in verified studio artwork before public promotional launch. Neither AI enhancement nor upscaling establishes redistribution permission.
3. **MP4 Container Fast Start Investigation (Verified Lossless Remux Benchmark):**
   - Original source [`private-media/veezha-veera.mp4`](../private-media/veezha-veera.mp4) (`122,312,565 B`, `SHA-256: 7d5a7aea2509a5e2a0e92e526ecd72c7102ab5cc8a054128878073b1b775fd1a`, duration `238.292s`) has boxes `ftyp (0) -> free (32) -> mdat (40) -> moov (122,137,968)` (`fastStartMoovBeforeMdat: false`).
   - Tested a separate lossless FFmpeg (`N-92722-gf22fcd4483`) `-c copy -movflags +faststart` remux outside tracked Git (`122,312,506 B`, `SHA-256: d1684c83586b2ff92fee5eac49a0a9d73afe59a5d26c68b40e04b8c0a47c6b30`, boxes `ftyp -> moov (32..174,570) -> free -> mdat`), leaving the original file untouched.
   - **Cinematic cue & audio sync compatibility:** Decoded mono 44.1 kHz `pcm_s16le` WAV hashes matched bit-for-bit across both files (`SHA-256: aa474ad609722b1d26705765f9d0f94629ec3add0abe8dcac165f18d52dd022c`, `1920×1080 H.264 24fps` / `44100 Hz AAC-LC`, `duration: 238.291667s`). Only file-hash/size-bound checks (`cueSourceHash` in `scripts/analyze-audio.mjs` and `release.localBytes === 122312565` for local file-picker recognition) differ if a remuxed file replaces the source.
   - **Observed startup impact:** Eliminated multi-range upfront metadata roundtrips (`2–3` HTTP `206` range requests -> `1` sequential request) and reduced cold Chapter III seek latency in Chromium CDP (`205 ms` -> `69 ms` on loopback), though click-to-playing remained `~766–848 ms` locally due to the intentional `750 ms` cinema ticket tear choreography.

## 4. Unresolved Approval Dependencies (Blocker Status)

**Audit Finding A02 remains OPEN** until public hosting rights are verified or a public-safe configuration (`Mode C` default / `Mode B` cleared demo) is explicitly approved. Having capability-aware fallback code and provenance documentation does not resolve public distribution clearance for the remote Blob MP4 or unverified artwork.

