---
name: moondevs-release-media
description: Implement or refine Moondevs release media, including track or artwork swaps, the shared audio player, Web Audio visualization, trailer playback, captions, and asset attribution.
---

# Build and maintain release media

1. Trace the current audio, trailer, poster, caption, and download references. When replacing an asset, update all references that use it, including title, cover, credits, captions, and previews when applicable. Keep release metadata and paths together using the target project's existing conventions.
2. Use a single audio element and keep every control synchronized from its events and state. Support play, pause, seek, elapsed time, duration, volume, mute, replay, and loading or error feedback. Start audible playback on user action and handle a rejected play request. Keep native playback available if optional enhancements fail.
3. Drive the visualizer with real data from a Web Audio analyser. Resume the audio context after a user gesture when needed. Stop animation-frame updates on pause, end, or teardown. Respect reduced motion and preserve ordinary playback if audio analysis is unavailable.
4. Coordinate track and trailer playback so only one plays at a time. Require a user action to resume the previous source. Use a responsive poster and controls, defer full trailer transfer, and support captions and fullscreen where the content and browser allow.
5. Prefer original, licensed, public-domain, or explicitly authorized media. Check source and license before bundling a commercial song or footage. Identify demo media honestly, document provenance and known license gaps, and use only verified streaming URLs. When a release change is requested, preserve working share and download destinations and test the replacement through the normal UI.
