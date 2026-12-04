import { createAudioAnalysis } from './audio.js'
import { cinematicCues } from './cinematic-cues.js'

function cueStrength(seconds) {
  let low = 0
  let high = cinematicCues.length
  while (low < high) {
    const middle = (low + high) >>> 1
    if (cinematicCues[middle][0] <= seconds) low = middle + 1
    else high = middle
  }
  if (!low) return 0
  const [time, strength] = cinematicCues[low - 1]
  const elapsed = seconds - time
  return elapsed < .55 ? strength * Math.exp(-elapsed * 8) : 0
}

export function createAtmosphere(video, layer, motion, onFrame) {
  const audio = createAudioAnalysis(video)
  let visible = true
  let enabled = true
  let knownMedia = true
  let armed = false
  let running = false
  let request = 0
  let previous = 0
  let accent = 1
  const lastValues = new Map()

  function write(name, value) {
    const rounded = value.toFixed(2)
    if (lastValues.get(name) === rounded) return
    lastValues.set(name, rounded)
    layer.style.setProperty(name, rounded)
  }

  function draw(now) {
    request = 0
    if (!running) return
    request = requestAnimationFrame(draw)
    const delta = previous ? (now - previous) / 1000 : 1 / 30
    if (delta < .028) return
    previous = now
    const frame = audio.sample(Math.min(delta, .1))
    // Video time is authoritative for live and precomputed effects.
    const cue = knownMedia ? cueStrength(video.currentTime) : 0
    const bass = Math.min(.85, (frame.bands[0] * .58 + frame.bands[1] * .42 + cue * .36) * accent)
    const attack = Math.min(.9, Math.max(frame.impulse, cue) * accent)
    const air = Math.min(.72, (frame.bands[2] * .46 + frame.bands[4] * .22 + cue * .28) * accent)
    write('--bass', bass)
    write('--attack', attack)
    write('--air', air)
    onFrame?.({ bass, attack, air })
  }

  function reset() {
    audio.reset()
    previous = 0
    write('--bass', 0)
    write('--attack', 0)
    write('--air', 0)
  }

  function sync() {
    const shouldRun = enabled && !motion.matches && visible && !document.hidden &&
      armed && !video.paused && !video.ended && !video.seeking
    if (shouldRun === running) return
    running = shouldRun
    layer.dataset.active = String(running)
    if (running) request = requestAnimationFrame(draw)
    else {
      cancelAnimationFrame(request)
      request = 0
      reset()
    }
  }

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      sync()
    }).observe(layer)
  }
  video.addEventListener('playing', () => { armed = true; sync() })
  for (const event of ['waiting', 'emptied']) video.addEventListener(event, () => { armed = false; sync() })
  for (const event of ['pause', 'ended', 'seeking', 'seeked']) video.addEventListener(event, sync)
  video.addEventListener('volumechange', audio.syncMute)
  document.addEventListener('visibilitychange', sync)
  motion.addEventListener('change', sync)

  return {
    unlock: audio.resume,
    setEnabled(value) { enabled = value; sync() },
    setChapter(chapter) {
      accent = chapter.intensity
      layer.style.setProperty('--chapter-tint', chapter.tint)
    },
    setKnownMedia(value) { knownMedia = value; reset() },
    reset,
  }
}
