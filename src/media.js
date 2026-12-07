/**
 * Capability-aware media source resolver.
 * Distinguishes:
 *   Mode A ('local-direct'): Local original MP4 or user-chosen local MP4 (full audio FFT, chapters, Fit/Fill)
 *   Mode B ('rights-cleared-demo'): Configured rights-cleared public clip when supplied in release config
 *   Mode C ('official-embed'): Verified Divo Music official YouTube lyrical video / watch link (no fabricated audio reactivity)
 *   Mode 'unavailable': No local direct clip present yet; user can load official embed or choose a local MP4
 */

export const CAPABILITIES = Object.freeze({
  'local-direct': Object.freeze({
    mode: 'local-direct',
    label: 'Local original MP4',
    canPlayDirectVideo: true,
    canAnalyseAudio: true,
    canUseDeterministicCues: true,
    canChangeFit: true,
    canControlVolume: true,
    canSeekPrecision: true,
  }),
  'rights-cleared-demo': Object.freeze({
    mode: 'rights-cleared-demo',
    label: 'Public demo video',
    canPlayDirectVideo: true,
    canAnalyseAudio: true,
    canUseDeterministicCues: false,
    canChangeFit: true,
    canControlVolume: true,
    canSeekPrecision: true,
  }),
  'official-embed': Object.freeze({
    mode: 'official-embed',
    label: 'Official YouTube embed',
    canPlayDirectVideo: false,
    canAnalyseAudio: false,
    canUseDeterministicCues: false,
    canChangeFit: false,
    canControlVolume: false,
    canSeekPrecision: false,
  }),
  unavailable: Object.freeze({
    mode: 'unavailable',
    label: 'No local MP4 loaded',
    canPlayDirectVideo: false,
    canAnalyseAudio: false,
    canUseDeterministicCues: false,
    canChangeFit: false,
    canControlVolume: false,
    canSeekPrecision: false,
  }),
})

export function getCapabilities(mode) {
  return CAPABILITIES[mode] || CAPABILITIES.unavailable
}

/**
 * Probes server media availability cleanly without triggering broken video requests when possible.
 * Works both on Node preview server (`/api/media-status`) and generic static servers (`HEAD` request).
 */
export async function detectInitialMediaAvailability(release) {
  if (typeof window === 'undefined' || location.protocol === 'file:') {
    return {
      mode: 'local-direct',
      sourceUrl: release.localPath,
      reason: 'file-protocol',
    }
  }

  const isLocalPreview = location.hostname === '127.0.0.1' || location.hostname === 'localhost'
  if (isLocalPreview) {
    try {
      const statusRes = await fetch('./api/media-status', { cache: 'no-store' })
      const type = statusRes.headers.get('content-type') || ''
      if (statusRes.ok && type.includes('application/json')) {
        const data = await statusRes.json()
        if (data.localClipAvailable) {
          return { mode: 'local-direct', sourceUrl: release.localPath, bytes: data.localClipBytes }
        }
        if (release.publicMediaPath) {
          return { mode: 'rights-cleared-demo', sourceUrl: release.publicMediaPath }
        }
        return { mode: 'unavailable', sourceUrl: null, reason: 'missing-local-clip' }
      }
    } catch {
      // Fall through to standard HTTP HEAD probe on generic static servers
    }
  }

  try {
    const head = await fetch(release.localPath, { method: 'HEAD', cache: 'no-store' })
    if (head.ok) {
      return { mode: 'local-direct', sourceUrl: release.localPath }
    }
  } catch {
    // Ignore probe errors; fallback mode handles unavailability safely
  }

  if (release.publicMediaPath) {
    return { mode: 'rights-cleared-demo', sourceUrl: release.publicMediaPath }
  }
  return { mode: 'unavailable', sourceUrl: null, reason: 'missing-local-clip' }
}

/**
 * Mounts an official verified Divo Music YouTube embed inside the stage container on explicit user action.
 */
export function mountOfficialEmbed(container, officialVideo) {
  if (!container || !officialVideo?.embedUrl) return null
  const existing = container.querySelector('iframe.official-embed-frame')
  if (existing) return existing
  const iframe = document.createElement('iframe')
  iframe.className = 'official-embed-frame'
  iframe.src = officialVideo.embedUrl
  iframe.title = `${officialVideo.channel || 'Official'} — Veezha Veera`
  iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share'
  iframe.referrerPolicy = 'strict-origin-when-cross-origin'
  iframe.allowFullscreen = true
  container.replaceChildren(iframe)
  return iframe
}
