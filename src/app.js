import { release, chapters, chapterAt, formatClock, releaseConfig, totalChapterNumeral } from './release.js'
import { createAtmosphere } from './atmosphere.js'
import { createRainSystem } from './rain.js'
import { createBloodSystem } from './blood.js'
import { createParallax } from './parallax.js'
import { createCinemaTicket } from './ticket.js'
import { initSite } from './site.js'

const $ = id => document.getElementById(id)
const video = $('media')
const journey = $('journey')
const screen = $('screen')
const panel = $('chapter-panel')
const controls = $('media-controls')
const player = $('player-ui')
const toggle = $('toggle-playback')
const playButton = $('play-command')
const sound = $('enable-sound')
const volume = $('volume')
const seek = $('video-seek')
const fullscreen = $('fullscreen')
const fit = $('fit-mode')
const effects = $('visual-effects')
const gate = $('entrance-gate')
const enter = $('enter-experience')
const mutedEntry = $('enter-muted')
const ending = $('ending')
const fileInput = $('video-file')
initSite(releaseConfig)
const chapterList = [...document.querySelectorAll('[data-cue]')]
const cueCards = chapterList.map((button, index) => ({
  button,
  number: chapters[index].numeral,
  time: button.querySelector('.cue-time'),
}))
const mediaQuery = matchMedia('(prefers-reduced-motion: reduce)')
const rain = createRainSystem($('rain-canvas'), journey, mediaQuery)
const blood = createBloodSystem($('blood-canvas'), screen, mediaQuery, releaseConfig.effects)
const entranceParallax = createParallax(gate, mediaQuery)
const releaseParallax = createParallax(document.querySelector('.release-art'), mediaQuery)
const ticket = createCinemaTicket(enter, $('ticket-particles'), mediaQuery, releaseConfig.ticket)
const atmosphere = createAtmosphere(video, $('atmosphere'), mediaQuery, ({ attack, impact }) => {
  if (!entered || !ending.hidden) return
  if (chapters[active]?.rain > 0) rain.pulse(attack)
  if (impact) blood.trigger(impact.level, chapters[active]?.blood, impact.strength)
}, releaseConfig.effects)
const clamp = (value, max, min = 0) => Math.min(max, Math.max(min, value))
const EFFECTS_MODES = ['cinematic', 'subtle', 'off']
let effectsMode = mediaQuery.matches
  ? 'off'
  : ((navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) || navigator.connection?.saveData || matchMedia('(pointer: coarse)').matches)
      ? 'subtle'
      : 'cinematic'
let pendingTime = linkedTime()
let active = -1
let objectUrl = ''
let noticeTimer = 0
let controlsTimer = 0
let endingRainTimer = 0
let overlayProtectTimer = 0
const introTimers = []
let entered = false
let entering = false
let needsFile = false
let requestedSound = true
let keyboardEntry = false
let experienceState = 'intro'
let tearCompleted = false
let pendingPlaybackReady = false
let scrubbing = false
let scrubTimer = 0

function setExperienceState(nextState) {
  experienceState = nextState
  journey.dataset.state = nextState
  const inOpening = nextState === 'intro' || nextState === 'entering'
  const controlsReady = nextState === 'playing' || nextState === 'paused'

  gate.inert = !inOpening && entered
  panel.hidden = !entered
  panel.inert = !entered

  player.inert = inOpening
  controls.hidden = !controlsReady
  controls.inert = !controlsReady
  toggle.inert = !controlsReady

  if (nextState === 'playing') {
    blood.setPlaying(true)
    blood.setPaused(false)
  } else if (nextState === 'paused') {
    blood.setPaused(true)
  } else {
    blood.setPlaying(false)
  }
}

function duration() {
  return Number.isFinite(video.duration) && video.duration > 0 ? video.duration : release.duration
}

function linkedTime() {
  const values = new URLSearchParams(location.search)
  const timestamp = values.get('t')
  if (timestamp !== null && /^\d+(?:\.\d{1,3})?$/.test(timestamp)) {
    return clamp(Number(timestamp), release.duration - .1)
  }
  const chapter = chapters.find(item => '#' + item.slug === location.hash)
  return chapter?.at ?? null
}

function revealChapter(chapter) {
  const title = document.createElement('div')
  title.className = 'chapter-reveal'
  title.dataset.chapter = chapter.slug
  title.style.setProperty('--cue-color', chapter.accent)
  const number = document.createElement('div')
  number.className = 'reveal-index'
  number.textContent = 'Chapter ' + chapter.numeral + ' / ' + totalChapterNumeral
  const mask = document.createElement('div')
  mask.className = 'reveal-mask'
  const heading = document.createElement('strong')
  heading.textContent = chapter.label + '.'
  const copy = document.createElement('p')
  copy.textContent = chapter.copy
  mask.append(heading)
  title.append(number, mask, copy)
  $('chapter-overlay').replaceChildren(title)
  clearTimeout(overlayProtectTimer)
  blood.setOverlayProtected(true)
  overlayProtectTimer = setTimeout(() => blood.setOverlayProtected(false), 3500)
}

function render(previewSeconds = null) {
  const total = duration()
  const position = clamp(previewSeconds ?? video.currentTime, total)
  const index = chapterAt(position)
  if (index !== active) {
    active = index
    const chapter = chapters[index]
    screen.dataset.chapter = chapter.slug
    screen.style.setProperty('--chapter-accent', chapter.accent)
    atmosphere.setChapter(chapter)
    blood.setWind(chapter.rain ?? 0)
    if (entered && ending.hidden) rain.setIntensity(chapter.rain ?? 0)
    $('chapter-counter').textContent = chapter.numeral + ' / ' + totalChapterNumeral
    $('chapter-title').textContent = chapter.label
    cueCards.forEach(({button}, i) => {
      if (i === index) button.setAttribute('aria-current', 'step')
      else button.removeAttribute('aria-current')
      button.classList.toggle('completed', i < index)
    })
    if (entered && ending.hidden) revealChapter(chapter)
  }
  const rangeStart = Math.min(chapters[index].at, total)
  const rangeEnd = Math.min(chapters[index + 1]?.at ?? total, total)
  const filled = clamp((position - rangeStart) / (Math.max(.01, rangeEnd - rangeStart)), 1)
  chapterList[index].style.setProperty('--progress', (filled * 100).toFixed(1) + '%')
  const percent = position / total
  if (previewSeconds === null && !scrubbing) seek.value = Math.round(percent * 1000)
  seek.style.setProperty('--seek-fill', (percent * 100).toFixed(1) + '%')
  seek.setAttribute('aria-valuetext', formatClock(position) + ' of ' + formatClock(total))
  const stamp = formatClock(position) + ' / ' + formatClock(total)
  if ($('video-time').textContent !== stamp) $('video-time').textContent = stamp
}

function notice(message) {
  clearTimeout(noticeTimer)
  $('notice').hidden = false
  $('notice').textContent = message
  noticeTimer = setTimeout(() => { $('notice').hidden = true }, 5500)
}

function entranceStatus(message, label = 'Enter the experience') {
  $('entrance-status').textContent = message
  $('enter-label').textContent = label
}

function setEntering(value) {
  entering = value
  enter.setAttribute('aria-disabled', String(value))
  mutedEntry.setAttribute('aria-disabled', String(value))
}

function feedback(message, pickFile) {
  needsFile = pickFile
  $('video-status').textContent = message
  $('recover').textContent = pickFile ? 'Choose MP4' : 'Try playback'
  $('feedback').hidden = false
}

function showMediaError() {
  if (entered) {
    setExperienceState('error')
    feedback('Select the local Veezha Veera video to recover playback.', true)
  } else {
    setEntering(false)
    tearCompleted = false
    pendingPlaybackReady = false
    ticket.reset()
    setExperienceState('error')
    entranceStatus('Select the local Veezha Veera video to continue.', 'Choose video')
  }
}

async function play(allowMutedFallback = false) {
  try {
    await video.play()
  } catch (error) {
    if (error.name === 'AbortError' && entered) return
    if (allowMutedFallback && error.name === 'NotAllowedError' && !video.muted) {
      video.muted = true
      notice('Playback started muted. Use the sound control to listen.')
      return play()
    }
    if (video.error) showMediaError()
    else if (!entered) {
      setEntering(false)
      tearCompleted = false
      pendingPlaybackReady = false
      ticket.reset()
      setExperienceState('intro')
      entranceStatus('Press Enter the experience to try playback again.')
    } else {
      setExperienceState('error')
      feedback('Playback could not start. Try again.', false)
    }
  }
}

function setTime(seconds) {
  pendingTime = seconds
  if (video.readyState < 1) return
  video.currentTime = clamp(pendingTime, duration())
  pendingTime = null
  if (video.currentTime < duration()) {
    clearTimeout(endingRainTimer)
    ending.hidden = true
    if (entered) {
      setExperienceState(video.paused ? 'paused' : 'playing')
      rain.setIntensity(chapters[active]?.rain ?? 0)
    }
  }
  render()
}

function startExperience(withSound, keyboard = false) {
  if (entering) return
  requestedSound = withSound
  keyboardEntry = keyboard
  if (video.error || !video.getAttribute('src')) {
    fileInput.click()
    return
  }
  setEntering(true)
  setExperienceState('entering')
  tearCompleted = false
  pendingPlaybackReady = false
  if (pendingTime !== null) setTime(pendingTime)
  video.muted = !withSound
  if (withSound) atmosphere.unlock()
  play(withSound)
  ticket.triggerTear({ playSound: withSound, getAudioContext: atmosphere.getAudioContext }).then(() => {
    tearCompleted = true
    if (pendingPlaybackReady && !entered && entering) {
      render()
      finishEntrance()
    } else if (!entered && entering) {
      $('entrance-status').textContent = 'Opening…'
    }
  })
}

enter.addEventListener('click', event => startExperience(true, !event.detail))
mutedEntry.addEventListener('click', event => startExperience(false, !event.detail))

function clearIntroTimers() {
  while (introTimers.length) clearTimeout(introTimers.pop())
}

function warmVideoBuffer() {
  if (!navigator.connection?.saveData && video.preload !== 'auto') {
    video.preload = 'auto'
  }
}

function runOpeningChoreography() {
  clearIntroTimers()
  if (mediaQuery.matches) {
    gate.dataset.stage = 'ready'
    rain.setIntensity(0)
    warmVideoBuffer()
    return
  }
  gate.dataset.stage = 'intro'
  rain.setIntensity(0)
  introTimers.push(
    setTimeout(() => {
      if (!entered) gate.dataset.stage = 'forest'
    }, 350),
    setTimeout(() => {
      if (!entered) {
        gate.dataset.stage = 'poster'
        rain.setIntensity(0.52)
      }
    }, 1150),
    setTimeout(() => {
      if (!entered) {
        gate.dataset.stage = 'ready'
        warmVideoBuffer()
      }
    }, 2050),
  )
}

function finishEntrance() {
  const moveFocus = keyboardEntry || gate.contains(document.activeElement)
  clearIntroTimers()
  gate.dataset.stage = 'ready'
  entered = true
  setEntering(false)
  pendingPlaybackReady = false
  entranceParallax.setEnabled(false)
  journey.dataset.entered = ''
  setExperienceState('playing')
  rain.setIntensity(chapters[active]?.rain ?? 0)
  if (moveFocus) player.focus({ preventScroll: true })
  revealChapter(chapters[active])
}

function selectChapter(index) {
  setTime(chapters[index].at)
  if (video.error) fileInput.click()
  else play()
}

chapterList.forEach((button, index) => button.addEventListener('click', () => selectChapter(index)))
window.addEventListener('hashchange', () => {
  const chapter = chapters.find(item => '#' + item.slug === location.hash)
  if (chapter && entered) setTime(chapter.at)
  else if (!entered) pendingTime = linkedTime()
})

function syncMetadata() {
  seek.disabled = video.readyState < 1
  if ((entering || entered) && pendingTime !== null) setTime(pendingTime)
  for (const [index, { number, time }] of cueCards.entries()) {
    time.textContent = number + '   ' + formatClock(Math.min(chapters[index].at, duration()))
  }
  render()
}
video.addEventListener('loadedmetadata', syncMetadata)
video.addEventListener('emptied', () => { seek.disabled = true })
for (const event of ['timeupdate', 'seeked', 'durationchange']) video.addEventListener(event, () => render())
video.addEventListener('error', showMediaError)
video.addEventListener('playing', () => {
  $('feedback').hidden = true
  delete screen.dataset.buffering
  if (!entered && entering) {
    if (tearCompleted) {
      render()
      finishEntrance()
    } else {
      pendingPlaybackReady = true
    }
  } else if (entered) {
    ending.hidden = true
    setExperienceState('playing')
  }
  updateControls()
})
video.addEventListener('waiting', () => { screen.dataset.buffering = ''; blood.setPaused(true) })
video.addEventListener('pause', () => {
  delete screen.dataset.buffering
  if (entered && !video.ended) setExperienceState('paused')
})
video.addEventListener('seeking', () => { blood.reset() })

function syncSound() {
  const muted = video.muted || !video.volume
  const label = muted ? 'Enable sound' : 'Mute sound'
  sound.setAttribute('aria-label', label)
  sound.setAttribute('aria-pressed', String(muted))
  $('sound-icon').setAttribute('d', muted ? 'M15 9l6 6m0-6l-6 6' : 'M15 9q4 3 0 6m2-8q7 5 0 10')
  volume.value = video.volume
}
video.addEventListener('volumechange', syncSound)

function toggleSound() {
  if (video.muted || !video.volume) {
    if (!video.volume) video.volume = .75
    video.muted = false
    atmosphere.unlock()
  } else video.muted = true
  syncSound()
}
sound.addEventListener('click', toggleSound)

function setVolume(value) {
  video.volume = clamp(value, 1)
  if (video.volume && video.muted) {
    video.muted = false
    atmosphere.unlock()
  }
  syncSound()
}
volume.addEventListener('input', () => setVolume(Number(volume.value)))

function showControls() {
  clearTimeout(controlsTimer)
  delete screen.dataset.hideControls
  if (!entered || video.paused || video.ended || scrubbing) return
  controlsTimer = setTimeout(() => { screen.dataset.hideControls = '' }, 3200)
}

function updateControls() {
  const paused = video.paused || video.ended
  screen.dataset.paused = String(paused)
  const label = paused ? 'Play video' : 'Pause video'
  for (const button of [toggle, playButton]) button.setAttribute('aria-label', label)
  $('play-icon').setAttribute('d', paused ? 'M9 5 19 12 9 19Z' : 'M9 5v14m6-14v14')
  showControls()
}
for (const event of ['play', 'pause', 'ended', 'emptied']) video.addEventListener(event, updateControls)
for (const event of ['pointermove', 'focusin']) screen.addEventListener(event, showControls)

function togglePlay() {
  if (video.ended) replay()
  else if (video.paused) {
    if (!video.muted) atmosphere.unlock()
    play()
  } else video.pause()
}
toggle.addEventListener('click', event => {
  if (matchMedia('(pointer: coarse)').matches && Object.hasOwn(screen.dataset, 'hideControls') && event.detail) showControls()
  else togglePlay()
})
toggle.hidden = false
playButton.addEventListener('click', togglePlay)
seek.addEventListener('input', () => {
  scrubbing = true
  const preview = duration() * Number(seek.value) / 1000
  render(preview)
  showControls()
  if (!scrubTimer) {
    scrubTimer = setTimeout(() => {
      scrubTimer = 0
      setTime(duration() * Number(seek.value) / 1000)
    }, 110)
  }
})
seek.addEventListener('change', () => {
  clearTimeout(scrubTimer)
  scrubTimer = 0
  scrubbing = false
  setTime(duration() * Number(seek.value) / 1000)
  showControls()
})

fit.addEventListener('click', () => {
  const fitting = fit.getAttribute('aria-pressed') !== 'true'
  fit.setAttribute('aria-pressed', String(fitting))
  fit.textContent = fitting ? 'Fill' : 'Fit'
  screen.classList.toggle('fit-video', fitting)
})
function applyEffectsMode(mode) {
  effectsMode = mode
  const enabled = mode !== 'off'
  const labels = { cinematic: 'Effects: Full', subtle: 'Effects: Subtle', off: 'Effects: Off' }
  const titles = {
    cinematic: 'Visual effects: Full (click to switch)',
    subtle: 'Visual effects: Subtle (click to switch)',
    off: 'Visual effects: Off (click to switch)',
  }
  effects.textContent = labels[mode]
  effects.dataset.mode = mode
  effects.title = titles[mode]
  effects.setAttribute('aria-pressed', String(enabled))
  journey.dataset.effectsMode = mode
  journey.classList.toggle('effects-off', !enabled)
  atmosphere.setEnabled(enabled)
  atmosphere.setScale(mode === 'subtle' ? 0.55 : 1)
  rain.setEnabled(enabled)
  rain.setScale(mode === 'subtle' ? 0.45 : 1)
  blood.setMode(mode)
  releaseParallax.setEnabled(enabled)
  if (!entered) entranceParallax.setEnabled(enabled)
}

effects.addEventListener('click', () => {
  const next = EFFECTS_MODES[(EFFECTS_MODES.indexOf(effectsMode) + 1) % EFFECTS_MODES.length]
  applyEffectsMode(next)
})

const desktopFullscreen = document.fullscreenEnabled && journey.requestFullscreen
const nativeFullscreen = typeof video.webkitEnterFullscreen === 'function'
fullscreen.hidden = !desktopFullscreen && !nativeFullscreen
async function toggleFullscreen() {
  try {
    if (document.fullscreenElement === journey) await document.exitFullscreen()
    else if (desktopFullscreen) await journey.requestFullscreen()
    else if (nativeFullscreen) video.webkitEnterFullscreen()
  } catch {
    notice('Fullscreen is unavailable in this browser window.')
  }
}
fullscreen.addEventListener('click', toggleFullscreen)
document.addEventListener('fullscreenchange', () => {
  const label = document.fullscreenElement === journey ? 'Exit fullscreen' : 'Fullscreen'
  fullscreen.setAttribute('aria-label', label)
  fullscreen.title = label + ' (F)'
})

video.addEventListener('ended', () => {
  render()
  $('chapter-overlay').replaceChildren()
  ending.hidden = false
  setExperienceState('ended')
  clearTimeout(endingRainTimer)
  rain.setIntensity(0.42)
  endingRainTimer = setTimeout(() => {
    if (!ending.hidden) rain.setIntensity(0.14)
  }, 4500)
  if (screen.contains(document.activeElement)) $('replay').focus({ preventScroll: true })
})

function replay() {
  clearTimeout(endingRainTimer)
  ending.hidden = true
  atmosphere.reset()
  blood.reset()
  setTime(0)
  setExperienceState('playing')
  rain.setIntensity(chapters[0]?.rain ?? 0)
  if (active === 0 && !$('chapter-overlay').children.length) revealChapter(chapters[0])
  player.focus({ preventScroll: true })
  if (!video.muted) atmosphere.unlock()
  play()
}
$('replay').addEventListener('click', replay)
for (const link of ending.querySelectorAll('a')) {
  link.addEventListener('click', () => {
    if (document.fullscreenElement === journey) document.exitFullscreen().catch(() => {})
  })
}

window.addEventListener('keydown', event => {
  if (!entered || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
  if (event.target.closest?.('button, a, input, select, textarea, summary, [contenteditable="true"]')) return
  if (!(event.target instanceof Node) || (!journey.contains(event.target) && event.target !== document.body)) return
  if (!document.fullscreenElement && journey.getBoundingClientRect().bottom < 80) return
  const key = event.key.toLowerCase()
  const shortcuts = {
    ' ': togglePlay,
    m: toggleSound,
    f: toggleFullscreen,
    arrowleft: () => setTime(video.currentTime - 5),
    arrowright: () => setTime(video.currentTime + 5),
    arrowup: () => setVolume(video.volume + .05),
    arrowdown: () => setVolume(video.volume - .05),
  }
  if (/^[1-9]$/.test(key) && Number(key) <= chapters.length) {
    event.preventDefault()
    selectChapter(Number(key) - 1)
  } else if (Object.hasOwn(shortcuts, key)) {
    event.preventDefault()
    shortcuts[key]()
    showControls()
  }
})

$('recover').addEventListener('click', () => {
  if (needsFile) fileInput.click()
  else play()
})
fileInput.addEventListener('change', () => {
  const file = fileInput.files[0]
  if (!file) return
  const previous = objectUrl
  objectUrl = URL.createObjectURL(file)
  atmosphere.setKnownMedia(file.size === release.localBytes)
  video.src = objectUrl
  if (previous) URL.revokeObjectURL(previous)
  fileInput.value = ''
  $('feedback').hidden = true
  if (entered) play()
  else {
    // A successful file pick replaces the failed media source before play().
    video.load()
    startExperience(requestedSound, keyboardEntry)
  }
})

$('share').addEventListener('click', async () => {
  const link = new URL(location.href)
  if (entered && link.protocol !== 'file:') link.searchParams.set('t', video.currentTime.toFixed(1))
  link.hash = active > 0 ? chapters[active].slug : ''
  if (link.protocol === 'file:') {
    notice('Open the local server preview to share a timestamp link.')
    return
  }
  try {
    if (navigator.share) {
      await navigator.share({ title: document.title, url: link.href })
      return
    }
  } catch (error) {
    if (error.name === 'AbortError') return
  }
  try {
    await navigator.clipboard.writeText(link.href)
    notice('Timestamp link copied.')
  } catch {
    notice('Copy this link: ' + link.href)
  }
})

applyEffectsMode(effectsMode)
setExperienceState('intro')
runOpeningChoreography()
if (video.error || !video.getAttribute('src')) showMediaError()
syncMetadata()
syncSound()
updateControls()

window.addEventListener('pagehide', () => {
  clearIntroTimers()
  clearTimeout(noticeTimer)
  clearTimeout(controlsTimer)
  clearTimeout(endingRainTimer)
  clearTimeout(overlayProtectTimer)
  clearTimeout(scrubTimer)
  rain.destroy()
  blood.destroy()
  ticket.destroy()
  atmosphere.destroy()
  entranceParallax.destroy()
  releaseParallax?.destroy()
  if (objectUrl) URL.revokeObjectURL(objectUrl)
})
