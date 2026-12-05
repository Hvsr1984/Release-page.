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

export function createAtmosphere(video, layer, motion, onFrame, effectsConfig = {}) {
  const audio = createAudioAnalysis(video)
  const majorImpacts = effectsConfig.majorImpacts || []
  const cooldowns = effectsConfig.cooldowns || { level1: 420, level2: 980, level3: 3200 }
  const bassSensitivity = effectsConfig.bassSensitivity ?? 0.56
  const percussionSensitivity = effectsConfig.percussionSensitivity ?? 0.64

  let visible = true
  let enabled = true
  let knownMedia = true
  let armed = false
  let running = false
  let request = 0
  let previous = 0
  let accent = 1
  let scale = 1
  let chapterBlood = { frequency: 0, maxLevel: 1 }
  let lastVideoTime = -1
  let lastL1 = 0
  let lastL2 = 0
  let lastL3 = 0
  let pulseValue = 0
  const lastValues = new Map()

  function write(name, value) {
    const rounded = value.toFixed(2)
    if (lastValues.get(name) === rounded) return
    lastValues.set(name, rounded)
    layer.style.setProperty(name, rounded)
  }

  function evaluateImpacts(delta, frame, cue) {
    const mediaTime = video.currentTime
    if (lastVideoTime < 0 || mediaTime < lastVideoTime || mediaTime - lastVideoTime > 0.65) {
      lastVideoTime = mediaTime
      return
    }
    const nowMs = performance.now()
    const freq = chapterBlood.frequency ?? 0

    // Level 3: verified major musical climaxes or exceptional Storm peak
    let majorHit = false
    for (let i = 0; i < majorImpacts.length; i++) {
      const target = majorImpacts[i]
      if (lastVideoTime < target && mediaTime >= target && mediaTime - target < 0.45) {
        majorHit = true
        break
      }
    }
    lastVideoTime = mediaTime

    const bassLevel = frame.bands[0] * 0.62 + frame.bands[1] * 0.38
    const attackLevel = Math.max(frame.impulse, cue)

    if ((majorHit || (freq >= 0.85 && frame.beat && attackLevel > 0.83 && bassLevel > 0.42)) &&
        nowMs - lastL3 >= cooldowns.level3) {
      lastL3 = nowMs
      lastL2 = nowMs
      lastL1 = nowMs
      pulseValue = Math.max(pulseValue, 0.88)
      onFrame?.({ bass: bassLevel, attack: attackLevel, impact: { level: 3, strength: 0.96 } })
      return
    }

    // Level 2: significant percussion transients scaled by chapter frequency
    const l2Threshold = 0.72 - percussionSensitivity * 0.24
    const l2Cooldown = cooldowns.level2 / Math.max(0.45, freq || 0.45)
    if (freq > 0.2 && ((frame.beat && attackLevel > l2Threshold) || cue > (0.86 - freq * 0.24)) &&
        nowMs - lastL2 >= l2Cooldown) {
      lastL2 = nowMs
      lastL1 = nowMs
      pulseValue = Math.max(pulseValue, 0.48)
      onFrame?.({ bass: bassLevel, attack: attackLevel, impact: { level: 2, strength: Math.min(1, attackLevel) } })
      return
    }

    // Level 1: subtle bass hit vignette + edge micro-particles
    const l1Threshold = 0.66 - bassSensitivity * 0.28
    if ((bassLevel > l1Threshold || cue > 0.56) && nowMs - lastL1 >= cooldowns.level1) {
      lastL1 = nowMs
      pulseValue = Math.max(pulseValue, 0.28)
      onFrame?.({ bass: bassLevel, attack: attackLevel, impact: { level: 1, strength: Math.max(bassLevel, cue * 0.6) } })
      return
    }

    onFrame?.({ bass: bassLevel, attack: attackLevel, impact: null })
  }

  function draw(now) {
    request = 0
    if (!running) return
    request = requestAnimationFrame(draw)
    const delta = previous ? (now - previous) / 1000 : 1 / 30
    if (delta < .028) return
    previous = now
    const clampedDelta = Math.min(delta, .1)
    const frame = audio.sample(clampedDelta)
    // Video time is authoritative for live and precomputed effects.
    const cue = knownMedia ? cueStrength(video.currentTime) : 0
    const bass = Math.min(.85, (frame.bands[0] * .58 + frame.bands[1] * .42 + cue * .36) * accent * scale)
    const attack = Math.min(.9, Math.max(frame.impulse, cue) * accent * scale)
    const air = Math.min(.72, (frame.bands[2] * .46 + frame.bands[4] * .22 + cue * .28) * accent * scale)
    pulseValue *= Math.exp(-clampedDelta * 4.5)
    write('--bass', bass)
    write('--attack', attack)
    write('--air', air)
    write('--blood-pulse', Math.min(.85, pulseValue * scale))
    evaluateImpacts(clampedDelta, frame, cue)
  }

  function reset() {
    audio.reset()
    previous = 0
    lastVideoTime = -1
    pulseValue = 0
    write('--bass', 0)
    write('--attack', 0)
    write('--air', 0)
    write('--blood-pulse', 0)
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
  const onVisibility = () => {
    if (document.hidden) lastVideoTime = -1
    sync()
  }
  const onMotion = () => sync()
  document.addEventListener('visibilitychange', onVisibility)
  motion.addEventListener('change', onMotion)

  return {
    unlock: audio.resume,
    getAudioContext: audio.getContext,
    setEnabled(value) { enabled = value; sync() },
    setScale(value) { scale = Math.max(0, Math.min(1, value)) },
    setChapter(chapter) {
      accent = chapter.intensity
      chapterBlood = chapter.blood || { frequency: 0, maxLevel: 1 }
      layer.style.setProperty('--chapter-tint', chapter.tint)
    },
    setKnownMedia(value) { knownMedia = value; reset() },
    reset,
    destroy() {
      enabled = false
      sync()
      document.removeEventListener('visibilitychange', onVisibility)
      motion.removeEventListener('change', onMotion)
    },
  }
}
