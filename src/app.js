import { release, chapters, chapterAt } from './release.js'
import { createAtmosphere } from './atmosphere.js'
import { createRainSystem } from './rain.js'
import { createParallax } from './parallax.js'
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
const chapterList = [...document.querySelectorAll('[data-cue]')]
const cueCards = chapterList.map((button, index) => ({
  button,
  number: chapters[index].numeral,
  time: button.querySelector('.cue-time'),
}))
const mediaQuery = matchMedia('(prefers-reduced-motion: reduce)')
const rain = createRainSystem($('rain-canvas'), journey, mediaQuery)
const entranceParallax = createParallax(gate, mediaQuery)
const releaseParallax = createParallax(document.querySelector('.release-art'), mediaQuery)
const atmosphere = createAtmosphere(video, $('atmosphere'), mediaQuery, ({ attack }) => {
  if (entered && ending.hidden && chapters[active]?.rain > 0) rain.pulse(attack)
})
const clamp = (value, max, min = 0) => Math.min(max, Math.max(min, value))
let pendingTime = linkedTime()
let active = -1
let objectUrl = ''
let noticeTimer = 0
let controlsTimer = 0
let endingRainTimer = 0
const introTimers = []
let entered = false
let entering = false
let needsFile = false
let requestedSound = true
let keyboardEntry = false

function clock(seconds) {
  const whole = Math.max(0, Math.floor(seconds || 0))
  return Math.floor(whole / 60) + ':' + String(whole % 60).padStart(2, '0')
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
  number.textContent = 'Chapter ' + chapter.numeral + ' / IV'
  const mask = document.createElement('div')
  mask.className = 'reveal-mask'
  const heading = document.createElement('strong')
  heading.textContent = chapter.label + '.'
  const copy = document.createElement('p')
  copy.textContent = chapter.copy
  mask.append(heading)
  title.append(number, mask, copy)
  $('chapter-overlay').replaceChildren(title)
}

function render() {
  const total = duration()
  const position = clamp(video.currentTime, total)
  const index = chapterAt(position)
  if (index !== active) {
    active = index
    const chapter = chapters[index]
    screen.dataset.chapter = chapter.slug
    screen.style.setProperty('--chapter-accent', chapter.accent)
    atmosphere.setChapter(chapter)
    if (entered && ending.hidden) rain.setIntensity(chapter.rain ?? 0)
    $('chapter-counter').textContent = chapter.numeral + ' / IV'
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
  seek.value = Math.round(percent * 1000)
  seek.style.setProperty('--seek-fill', (percent * 100).toFixed(1) + '%')
  seek.setAttribute('aria-valuetext', clock(position) + ' of ' + clock(total))
  const stamp = clock(position) + ' / ' + clock(total)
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
    feedback('Select the local Veezha Veera video to recover playback.', true)
  } else {
    setEntering(false)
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
      entranceStatus('Press Enter the experience to try playback again.')
    } else feedback('Playback could not start. Try again.', false)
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
    controls.inert = false
    toggle.inert = false
    if (entered) rain.setIntensity(chapters[active]?.rain ?? 0)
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
  entranceStatus('', 'Opening…')
  if (pendingTime !== null) setTime(pendingTime)
  video.muted = !withSound
  if (withSound) atmosphere.unlock()
  play(withSound)
}

enter.addEventListener('click', event => startExperience(true, !event.detail))
mutedEntry.addEventListener('click', event => startExperience(false, !event.detail))

function clearIntroTimers() {
  while (introTimers.length) clearTimeout(introTimers.pop())
}

function runOpeningChoreography() {
  clearIntroTimers()
  if (mediaQuery.matches) {
    gate.dataset.stage = 'ready'
    rain.setIntensity(0)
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
      if (!entered) gate.dataset.stage = 'ready'
    }, 2050),
  )
}

function finishEntrance() {
  const moveFocus = keyboardEntry || gate.contains(document.activeElement)
  clearIntroTimers()
  gate.dataset.stage = 'ready'
  entered = true
  setEntering(false)
  entranceParallax.setEnabled(false)
  player.inert = false
  panel.inert = false
  journey.dataset.entered = ''
  gate.inert = true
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
    time.textContent = number + '   ' + clock(Math.min(chapters[index].at, duration()))
  }
  render()
}
video.addEventListener('loadedmetadata', syncMetadata)
video.addEventListener('emptied', () => { seek.disabled = true })
for (const event of ['timeupdate', 'seeked', 'durationchange']) video.addEventListener(event, render)
video.addEventListener('error', showMediaError)
video.addEventListener('playing', () => {
  $('feedback').hidden = true
  delete screen.dataset.buffering
  if (!entered && entering) {
    render()
    finishEntrance()
  }
  updateControls()
})
video.addEventListener('waiting', () => { screen.dataset.buffering = '' })
video.addEventListener('pause', () => { delete screen.dataset.buffering })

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
  if (!entered || video.paused || video.ended) return
  controlsTimer = setTimeout(() => { screen.dataset.hideControls = '' }, 2300)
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
seek.addEventListener('input', () => { setTime(duration() * Number(seek.value) / 1000); showControls() })

fit.addEventListener('click', () => {
  const fitting = fit.getAttribute('aria-pressed') !== 'true'
  fit.setAttribute('aria-pressed', String(fitting))
  fit.textContent = fitting ? 'Fill' : 'Fit'
  screen.classList.toggle('fit-video', fitting)
})
effects.addEventListener('click', () => {
  const enabled = effects.getAttribute('aria-pressed') !== 'true'
  effects.setAttribute('aria-pressed', String(enabled))
  journey.classList.toggle('effects-off', !enabled)
  atmosphere.setEnabled(enabled)
  rain.setEnabled(enabled)
  releaseParallax.setEnabled(enabled)
  if (!entered) entranceParallax.setEnabled(enabled)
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
  controls.inert = true
  toggle.inert = true
  clearTimeout(endingRainTimer)
  rain.setIntensity(0.42)
  endingRainTimer = setTimeout(() => {
    if (!ending.hidden) rain.setIntensity(0.14)
  }, 4500)
  if (screen.contains(document.activeElement)) $('replay').focus({ preventScroll: true })
})

function replay() {
  clearTimeout(endingRainTimer)
  atmosphere.reset()
  setTime(0)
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
  if (/^[1-4]$/.test(key)) {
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

initSite()
runOpeningChoreography()
if (video.error || !video.getAttribute('src')) showMediaError()
syncMetadata()
syncSound()
updateControls()
