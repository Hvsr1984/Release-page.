# Veezha Veera – Into the Blood Wood

A single-page release experience for the Moon Devs × Zone Studios challenge. The supplied red-fog forest artwork opens The Entrance with layered fog, particles, a slow push-in and a short title reveal. The video fills the player edge to edge, with some cropping on screens that differ from the original aspect ratio.

## Local preview

On Windows, double-click Start-Preview.cmd to launch the local site in Chrome. Keep the server window open. The project uses Node.js 22 or newer and has no dependencies to install.

Alternatively, run npm run dev and open http://127.0.0.1:4173. The server streams private-media/veezha-veera.mp4 and handles byte-range requests for seeking.

## Playback

Select Enter the experience to start the original video with its audio. The forest fades as playback starts. Click or tap the video to pause, resume or replay. The bottom bar seeks, and the Fullscreen button expands playback where supported. Chapter titles and colored haze appear briefly over the same video. Reduced-motion preferences disable the poster movement. A single video element drives the four chapter markers. Select a chapter to jump there and continue playing. Credits and release details are below the player.

The chapter starts are approximately 0:00, 0:40, 1:50 and 2:20 for the supplied 3:58 recording. The chapter buttons and shared chapter links use the timings in src/release.js.

## Build and checks

    npm run lint
    npm run build
    node scripts/standalone.mjs
    node moondevs-smoke.mjs

The local standalone HTML embeds the supplied MP4 and runs offline. The static build uses the local preview server's media route. The release metadata and credits come from Divo Music. The entrance uses the supplied forest WebP. All original music and film rights belong to their respective owners. The integrated demo is for private viewing.


