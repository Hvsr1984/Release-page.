import { release, chapters, chapterAt, formatClock, releaseConfig, totalChapterNumeral } from './release.js'
import { detectInitialMediaAvailability, getCapabilities, mountOfficialEmbed } from './media.js'
import { createAtmosphere } from './atmosphere.js'
import { createRainSystem } from './rain.js'
import { createBloodSystem } from './blood.js'
import { createParallax } from './parallax.js'
import { createCinemaTicket } from './ticket.js'
import { initSite, initCinemaLoader, warmChapterThumbnails } from './site.js'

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
const seekWrap = $('seek-wrap')
const seekMarks = $('seek-marks')
const fullscreen = $('fullscreen')
const fit = $('fit-mode')
const effects = $('visual-effects')
const optionsToggle = $('options-toggle')
const controlsOptions = $('controls-options')
const gate = $('entrance-gate')
const enter = $('enter-experience')
const mutedEntry = $('enter-muted')
const entryRecovery = $('entrance-recovery')
const entryRetry = $('entry-retry')
const entryOfficial = $('entry-official')
const entryFile = $('entry-file')
const entryCancel = $('entry-cancel')
const entryExplore = $('entry-explore')
const embedHost = $('official-embed-host')
const embedBar = $('embed-bar')
const embedChooseFile = $('embed-choose-file')
const embedClose = $('embed-close')
const recoverButton = $('recover')
const recoverOfficial = $('recover-official')
const recoverFile = $('recover-file')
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
function getPlaybackRainClip(w, h) {
  let x = 0
  let y = 0
  let cw = w
  let ch = h
  if (screen.classList.contains('fit-video') && video.videoWidth > 0 && video.videoHeight > 0 && w > 0 && h > 0) {
    const videoRatio = video.videoWidth / video.videoHeight
    const boxRatio = w / h
    if (videoRatio > boxRatio) {
      ch = Math.round(w / videoRatio)
      y = Math.round((h - ch) / 2)
    } else {
      cw = Math.round(h * videoRatio)
      x = Math.round((w - cw) / 2)
    }
  }
  if (!controls.hidden && !Object.hasOwn(screen.dataset, 'hideControls')) {
    const screenRect = screen.getBoundingClientRect()
    const controlsRect = controls.getBoundingClientRect()
    if (controlsRect.height > 0) {
      const controlsTop = Math.floor(controlsRect.top - screenRect.top)
      const bottomLimit = Math.max(y, Math.min(y + ch, controlsTop))
      ch = Math.max(0, bottomLimit - y)
    }
  }
  return { x, y, width: cw, height: ch }
}
const rain = createRainSystem($('rain-canvas'), screen, mediaQuery, { getClipRect: getPlaybackRainClip })
const entranceRain = createRainSystem($('entrance-rain-canvas'), gate, mediaQuery)
const blood = createBloodSystem($('blood-canvas'), screen, mediaQuery, releaseConfig.effects)
const entranceParallax = createParallax(gate, mediaQuery)
const releaseParallax = createParallax(document.querySelector('.release-art'), mediaQuery)
const ticket = createCinemaTicket(enter, $('ticket-particles'), mediaQuery, releaseConfig.ticket)
const atmosphere = createAtmosphere(video, $('atmosphere'), mediaQuery, ({ attack, impact }) => {
  if (!entered || !ending.hidden || !capabilities.canAnalyseAudio) return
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

let mediaMode = video.getAttribute('src') ? 'local-direct' : 'local-direct'
let capabilities = getCapabilities(mediaMode)
let initialMediaAvailability = null
let pendingTime = linkedTime()
let active = -1
let objectUrl = ''
let noticeTimer = 0
let controlsTimer = 0
let endingRainTimer = 0
let overlayProtectTimer = 0
let loadingTimer = 0
let stallTimer = 0
let midBufferingTimer = 0
let gateHideTimer = 0
let pendingFrameId = 0
let pendingFrameRaf = 0
let chapterClearTimer = 0
const introTimers = []

let activeAttemptId = 0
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
let replayAttempt = 0
let replayGuardUntil = 0
let lastMarksDuration = 0

function promoteHeading(id, tagName) {
  const current = $(id)
  if (!current || current.tagName.toLowerCase() === tagName) return current
  const replacement = document.createElement(tagName)
  for (const attr of current.attributes) replacement.setAttribute(attr.name, attr.value)
  replacement.append(...current.childNodes)
  current.replaceWith(replacement)
  return replacement
}

function syncHeadingHierarchy(state) {
  if (state === 'official') {
    promoteHeading('entrance-title', 'h2')
    promoteHeading('title', 'h2')
    let officialHeading = document.getElementById('official-heading')
    if (!officialHeading) {
      officialHeading = document.createElement('h1')
      officialHeading.id = 'official-heading'
      officialHeading.className = 'sr-only'
      officialHeading.textContent = release.title + ' — Official Video'
      embedBar.prepend(officialHeading)
    }
    journey.setAttribute('aria-labelledby', 'official-heading')
    return
  }
  const existingOfficial = document.getElementById('official-heading')
  if (existingOfficial) existingOfficial.remove()
  if (entered) {
    promoteHeading('entrance-title', 'h2')
    promoteHeading('title', 'h1')
    journey.setAttribute('aria-labelledby', 'title')
  } else {
    promoteHeading('title', 'h2')
    promoteHeading('entrance-title', 'h1')
    journey.setAttribute('aria-labelledby', 'entrance-title')
  }
}

function applyCapabilities(mode) {
  mediaMode = mode
  capabilities = getCapabilities(mode)
  journey.dataset.mediaMode = mode
  fit.hidden = !capabilities.canChangeFit
  fit.disabled = !capabilities.canChangeFit
  effects.hidden = !capabilities.canAnalyseAudio
  effects.disabled = !capabilities.canAnalyseAudio
  if (!capabilities.canAnalyseAudio) {
    atmosphere.setEnabled(false)
    blood.setPlaying(false)
  } else {
    atmosphere.setEnabled(effectsMode !== 'off')
  }
}

function setOptionsOpen(open) {
  const next = Boolean(open)
  controls.dataset.optionsOpen = String(next)
  optionsToggle.setAttribute('aria-expanded', String(next))
  if (next) showControls()
}

function setExperienceState(nextState) {
  experienceState = nextState
  journey.dataset.state = nextState
  const inOpening = nextState === 'intro' || nextState === 'entering' || nextState === 'loading'
  const controlsReady = (nextState === 'playing' || nextState === 'paused') && capabilities.canPlayDirectVideo

  clearTimeout(gateHideTimer)
  if (!inOpening && entered) {
    gate.inert = true
    const settleMs = mediaQuery.matches ? 160 : 300
    gateHideTimer = setTimeout(() => {
      if (entered && experienceState !== 'intro') {
        gate.hidden = true
        delete journey.dataset.revealing
      }
    }, settleMs)
  } else if (nextState === 'official') {
    gate.inert = true
    gate.hidden = true
    delete journey.dataset.revealing
  } else {
    gate.hidden = false
    gate.inert = false
  }

  const showChapters = entered && nextState !== 'official'
  panel.hidden = !showChapters
  panel.inert = !showChapters

  const allowPlayer = !inOpening && nextState !== 'official'
  player.inert = !allowPlayer
  controls.hidden = !controlsReady
  controls.inert = !controlsReady
  toggle.inert = !controlsReady
  if (!controlsReady) setOptionsOpen(false)

  if (nextState === 'playing' && capabilities.canAnalyseAudio) {
    blood.setPlaying(true)
    blood.setPaused(false)
  } else if (nextState === 'paused') {
    blood.setPaused(true)
  } else {
    blood.setPlaying(false)
  }

  syncHeadingHierarchy(nextState)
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
  if (!capabilities.canUseDeterministicCues) return
  const overlay = $('chapter-overlay')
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
  heading.textContent = chapter.label
  const copy = document.createElement('p')
  copy.textContent = chapter.copy
  mask.append(heading)
  title.append(number, mask, copy)
  overlay.replaceChildren(title)
  clearTimeout(overlayProtectTimer)
  clearTimeout(chapterClearTimer)
  blood.setOverlayProtected(true)
  overlayProtectTimer = setTimeout(() => blood.setOverlayProtected(false), 1450)
  chapterClearTimer = setTimeout(() => { overlay.replaceChildren() }, 1550)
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
    if (entered && ending.hidden && capabilities.canAnalyseAudio) rain.setIntensity(chapter.rain ?? 0)
    $('chapter-counter').textContent = chapter.numeral + ' / ' + totalChapterNumeral
    $('chapter-title').textContent = chapter.label
    cueCards.forEach(({ button }, i) => {
      if (i === index) button.setAttribute('aria-current', 'step')
      else button.removeAttribute('aria-current')
      button.classList.toggle('completed', i < index)
    })
    if (entered && ending.hidden && capabilities.canUseDeterministicCues) revealChapter(chapter)
  }
  const rangeStart = Math.min(chapters[index].at, total)
  const rangeEnd = Math.min(chapters[index + 1]?.at ?? total, total)
  const filled = clamp((position - rangeStart) / (Math.max(.01, rangeEnd - rangeStart)), 1)
  chapterList[index].style.setProperty('--progress', (filled * 100).toFixed(1) + '%')
  const percent = position / total
  if (previewSeconds === null && !scrubbing) seek.value = Math.round(percent * 1000)
  const fillPercent = (percent * 100).toFixed(2) + '%'
  seek.style.setProperty('--seek-fill', fillPercent)
  if (seekWrap) seekWrap.style.setProperty('--seek-fill', fillPercent)
  if (Math.abs(total - lastMarksDuration) > 0.05) syncSeekMarks(total)
  if (seekMarks) {
    for (const mark of seekMarks.children) {
      const markAt = Number(mark.dataset.at || 0)
      mark.classList.toggle('is-passed', position >= markAt - 0.15)
    }
  }
  seek.setAttribute('aria-valuetext', formatClock(position) + ' of ' + formatClock(total))
  const stamp = formatClock(position) + ' / ' + formatClock(total)
  if ($('video-time').textContent !== stamp) $('video-time').textContent = stamp
}

function syncSeekMarks(total = duration()) {
  if (!seekMarks || !(total > 0)) return
  lastMarksDuration = total
  const fragment = document.createDocumentFragment()
  chapters.forEach((chapter, index) => {
    if (index === 0 || chapter.at <= 0 || chapter.at >= total) return
    const mark = document.createElement('span')
    mark.className = 'seek-mark'
    mark.dataset.at = String(chapter.at)
    mark.style.left = `${((chapter.at / total) * 100).toFixed(3)}%`
    fragment.append(mark)
  })
  seekMarks.replaceChildren(fragment)
}

function notice(message) {
  clearTimeout(noticeTimer)
  $('notice').hidden = false
  $('notice').textContent = message
  noticeTimer = setTimeout(() => { $('notice').hidden = true }, 5500)
}

function entranceStatus(message, label = releaseConfig.ticket?.cta || 'Play Veezha Veera') {
  $('entrance-status').textContent = message
  $('enter-label').textContent = label
}

function clearEntryTimers() {
  clearTimeout(loadingTimer)
  clearTimeout(stallTimer)
  loadingTimer = 0
  stallTimer = 0
}

function hideEntryRecovery() {
  delete gate.dataset.loadingState
  entryRecovery.hidden = true
  entryRetry.hidden = true
  entryOfficial.hidden = true
  entryFile.hidden = true
  entryCancel.hidden = true
}

function showEntryRecovery(mode) {
  entryRecovery.hidden = false
  if (mode === 'loading') {
    gate.dataset.loadingState = 'loading'
    entryRetry.hidden = true
    entryOfficial.hidden = true
    entryFile.hidden = true
    entryCancel.hidden = false
    entryExplore.hidden = false
  } else if (mode === 'stalled') {
    gate.dataset.loadingState = 'stalled'
    entryRetry.hidden = false
    entryOfficial.hidden = false
    entryFile.hidden = false
    entryCancel.hidden = false
    entryExplore.hidden = false
  } else {
    gate.dataset.loadingState = 'unavailable'
    entryRetry.hidden = true
    entryOfficial.hidden = false
    entryFile.hidden = false
    entryCancel.hidden = true
    entryExplore.hidden = false
  }
}

function setEntering(value) {
  entering = value
  enter.setAttribute('aria-disabled', String(value))
  mutedEntry.setAttribute('aria-disabled', String(value))
}

function feedback(message, pickFile) {
  needsFile = pickFile
  $('video-status').textContent = message
  recoverButton.textContent = pickFile ? 'Choose MP4' : 'Retry'
  recoverOfficial.hidden = false
  recoverFile.hidden = pickFile
  $('feedback').hidden = false
}

function showMediaError() {
  clearEntryTimers()
  if (entered) {
    setExperienceState('error')
    feedback('Unable to load the video stream. You can choose a local MP4 or watch the official release.', true)
  } else {
    setEntering(false)
    tearCompleted = false
    pendingPlaybackReady = false
    ticket.reset()
    setExperienceState('error')
    if (capabilities.mode === 'unavailable') {
      entranceStatus('Local preview clip not bundled in this checkout. Watch the official Divo Music video or choose your local MP4.', 'Play Veezha Veera')
    } else {
      entranceStatus('Local video could not load. Watch the official video or select a local MP4.', 'Play Veezha Veera')
    }
    showEntryRecovery('unavailable')
  }
}

function cancelFirstFrameWait() {
  if (pendingFrameId && typeof video.cancelVideoFrameCallback === 'function') {
    video.cancelVideoFrameCallback(pendingFrameId)
  }
  pendingFrameId = 0
  cancelAnimationFrame(pendingFrameRaf)
  pendingFrameRaf = 0
}

function waitForFirstFrame(myAttempt, onReady) {
  cancelFirstFrameWait()
  const commit = () => {
    if (myAttempt !== activeAttemptId || entered || !entering) return
    if (video.readyState >= 2) onReady()
  }
  if (typeof video.requestVideoFrameCallback === 'function') {
    pendingFrameId = video.requestVideoFrameCallback(() => {
      pendingFrameId = 0
      commit()
    })
  } else {
    pendingFrameRaf = requestAnimationFrame(() => {
      pendingFrameRaf = requestAnimationFrame(commit)
    })
  }
}

function cancelAttempt() {
  activeAttemptId += 1
  cancelFirstFrameWait()
  clearEntryTimers()
  clearTimeout(midBufferingTimer)
  delete screen.dataset.buffering
  delete journey.dataset.revealing
  if (!entered) {
    video.pause()
    setEntering(false)
    tearCompleted = false
    pendingPlaybackReady = false
    hideEntryRecovery()
    ticket.reset()
    setExperienceState('intro')
    entranceStatus('')
    enter.focus({ preventScroll: true })
  }
}

function armEntryTimers(myAttempt) {
  clearEntryTimers()
  loadingTimer = setTimeout(() => {
    if (myAttempt !== activeAttemptId || entered || !entering) return
    setExperienceState('loading')
    entranceStatus('Loading video…')
    showEntryRecovery('loading')
  }, 1050)

  stallTimer = setTimeout(() => {
    if (myAttempt !== activeAttemptId || entered || !entering) return
    setExperienceState('loading')
    entranceStatus('Video is taking longer than expected.')
    showEntryRecovery('stalled')
  }, 4800)
}

async function play(allowMutedFallback = false, attemptId = activeAttemptId) {
  try {
    await video.play()
    return true
  } catch (error) {
    if (attemptId && attemptId !== activeAttemptId) return false
    if (error.name === 'AbortError' && entered) return false
    if (allowMutedFallback && requestedSound && error.name === 'NotAllowedError' && !video.muted) {
      video.muted = true
      syncSound()
      notice('Playback started muted. Use the sound control to listen.')
      return play(false, attemptId)
    }
    if (attemptId && attemptId !== activeAttemptId) return false
    if (video.error) {
      showMediaError()
    } else if (!entered) {
      cancelAttempt()
      entranceStatus('Press Play Veezha Veera to try playback again.')
    } else {
      setExperienceState('error')
      feedback('Playback could not start. Try again.', false)
    }
    return false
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
      if (capabilities.canAnalyseAudio) rain.setIntensity(chapters[active]?.rain ?? 0)
    }
  }
  render()
}

function ensureDirectSource() {
  if (video.getAttribute('src')) return true
  const fallbackSrc = initialMediaAvailability?.sourceUrl || video.dataset.src
  if (!fallbackSrc) return false
  video.src = fallbackSrc
  return true
}

function activateOfficialEmbed() {
  activeAttemptId += 1
  clearEntryTimers()
  clearTimeout(midBufferingTimer)
  video.pause()
  setEntering(false)
  tearCompleted = false
  pendingPlaybackReady = false
  hideEntryRecovery()
  $('feedback').hidden = true
  delete screen.dataset.buffering
  entered = true
  applyCapabilities('official-embed')
  rain.setIntensity(0)
  mountOfficialEmbed(embedHost, release.officialVideo)
  embedHost.hidden = false
  embedBar.hidden = false
  setExperienceState('official')
  embedClose.focus({ preventScroll: true })
}

function closeOfficialEmbed() {
  embedHost.replaceChildren()
  embedHost.hidden = true
  embedBar.hidden = true
  entered = false
  delete journey.dataset.entered
  applyCapabilities(initialMediaAvailability?.mode === 'local-direct' || video.getAttribute('src') ? 'local-direct' : 'unavailable')
  ticket.reset()
  setExperienceState('intro')
  if (capabilities.mode === 'unavailable') {
    entranceStatus('Local preview clip not bundled in this checkout. Watch the official Divo Music video or choose your local MP4.')
    showEntryRecovery('unavailable')
  } else {
    entranceStatus('')
    hideEntryRecovery()
  }
  enter.focus({ preventScroll: true })
}

async function startExperience(withSound, keyboard = false) {
  if (entering) return
  requestedSound = withSound
  keyboardEntry = keyboard

  if (mediaInitPromise) await mediaInitPromise

  if (capabilities.mode === 'unavailable' && !video.getAttribute('src')) {
    entranceStatus('Local preview clip not bundled in this checkout. Watch the official Divo Music video or choose your local MP4.')
    showEntryRecovery('unavailable')
    if (keyboard) entryOfficial.focus({ preventScroll: true })
    return
  }

  ensureDirectSource()
  if (video.error || !video.getAttribute('src')) {
    showMediaError()
    return
  }

  const myAttempt = ++activeAttemptId
  setEntering(true)
  setExperienceState('entering')
  hideEntryRecovery()
  entranceStatus('')
  tearCompleted = false
  pendingPlaybackReady = false
  if (pendingTime !== null) setTime(pendingTime)
  video.preload = 'auto'
  video.muted = !withSound
  syncSound()
  if (withSound && capabilities.canAnalyseAudio) atmosphere.unlock()

  armEntryTimers(myAttempt)
  play(withSound, myAttempt)

  ticket.triggerTear({ playSound: withSound, getAudioContext: atmosphere.getAudioContext }).then(() => {
    if (myAttempt !== activeAttemptId || entered || !entering) return
    tearCompleted = true
    if (pendingPlaybackReady) {
      render()
      finishEntrance()
    } else {
      setExperienceState('loading')
      entranceStatus('Loading video…')
      showEntryRecovery('loading')
    }
  })
}

function retryEntry() {
  if (capabilities.mode === 'unavailable' && !video.getAttribute('src')) {
    fileInput.click()
    return
  }
  const myAttempt = ++activeAttemptId
  setEntering(true)
  hideEntryRecovery()
  setExperienceState('loading')
  entranceStatus('Loading video…')
  showEntryRecovery('loading')
  pendingPlaybackReady = false
  tearCompleted = true
  cancelFirstFrameWait()
  video.pause()
  video.preload = 'auto'
  ensureDirectSource()
  video.load()
  if (pendingTime !== null) setTime(pendingTime)
  video.muted = !requestedSound
  syncSound()
  if (requestedSound && capabilities.canAnalyseAudio) atmosphere.unlock()
  armEntryTimers(myAttempt)
  play(requestedSound, myAttempt)
}

enter.addEventListener('click', event => startExperience(true, !event.detail))
mutedEntry.addEventListener('click', event => startExperience(false, !event.detail))
enter.addEventListener('pointerenter', warmVideoBuffer, { once: true })
enter.addEventListener('pointerdown', warmVideoBuffer, { once: true })
enter.addEventListener('focus', warmVideoBuffer, { once: true })
mutedEntry.addEventListener('pointerenter', warmVideoBuffer, { once: true })
mutedEntry.addEventListener('pointerdown', warmVideoBuffer, { once: true })
mutedEntry.addEventListener('focus', warmVideoBuffer, { once: true })
entryRetry.addEventListener('click', retryEntry)
entryCancel.addEventListener('click', cancelAttempt)
entryOfficial.addEventListener('click', activateOfficialEmbed)
entryFile.addEventListener('click', () => fileInput.click())
entryExplore.addEventListener('click', () => { if (entering) cancelAttempt() })
embedChooseFile.addEventListener('click', () => fileInput.click())
embedClose.addEventListener('click', closeOfficialEmbed)

function clearIntroTimers() {
  while (introTimers.length) clearTimeout(introTimers.pop())
}

function warmVideoBuffer() {
  warmChapterThumbnails(chapters)
  if (!capabilities.canPlayDirectVideo) return
  if (!navigator.connection?.saveData && video.getAttribute('src') && video.preload !== 'auto') {
    video.preload = 'auto'
  }
}

function runOpeningChoreography() {
  clearIntroTimers()
  if (mediaQuery.matches) {
    gate.dataset.stage = 'ready'
    entranceRain.setIntensity(0)
    return
  }
  gate.dataset.stage = 'intro'
  entranceRain.setIntensity(0)
  introTimers.push(
    setTimeout(() => {
      if (!entered) gate.dataset.stage = 'forest'
    }, 30),
    setTimeout(() => {
      if (!entered) {
        gate.dataset.stage = 'poster'
        entranceRain.setIntensity(0.48)
      }
    }, 150),
    setTimeout(() => {
      if (!entered) gate.dataset.stage = 'ready'
    }, 560),
  )
}

function finishEntrance() {
  const moveFocus = keyboardEntry || gate.contains(document.activeElement)
  cancelFirstFrameWait()
  clearIntroTimers()
  clearEntryTimers()
  hideEntryRecovery()
  entranceStatus('')
  gate.dataset.stage = 'ready'
  entered = true
  setEntering(false)
  pendingPlaybackReady = false
  entranceRain.setIntensity(0)
  entranceParallax.setEnabled(false)
  journey.dataset.entered = ''
  journey.dataset.revealing = mediaQuery.matches ? 'reduced' : 'tear'
  setExperienceState('playing')
  rain.resize()
  if (capabilities.canAnalyseAudio) rain.setIntensity(chapters[active]?.rain ?? 0)
  if (moveFocus) player.focus({ preventScroll: true })
  revealChapter(chapters[active])
}

function selectChapter(index) {
  if (!capabilities.canPlayDirectVideo) return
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
  seek.disabled = !capabilities.canPlayDirectVideo || video.readyState < 1
  if ((entering || entered) && pendingTime !== null) setTime(pendingTime)
  for (const [index, { number, time }] of cueCards.entries()) {
    time.innerHTML = `<span aria-hidden="true">${number}</span> &middot; ${formatClock(Math.min(chapters[index].at, duration()))}`
  }
  syncSeekMarks(duration())
  render()
}
video.addEventListener('loadedmetadata', syncMetadata)
video.addEventListener('emptied', () => { seek.disabled = true })
for (const event of ['timeupdate', 'seeked', 'durationchange']) video.addEventListener(event, () => render())
video.addEventListener('error', () => {
  if (!video.getAttribute('src')) return
  showMediaError()
})
video.addEventListener('playing', () => {
  $('feedback').hidden = true
  clearTimeout(midBufferingTimer)
  delete screen.dataset.buffering
  if (!entered && (!entering || activeAttemptId === 0)) {
    video.pause()
    return
  }
  if (experienceState === 'official') {
    video.pause()
    return
  }
  if (!entered && entering) {
    const attemptAtEvent = activeAttemptId
    waitForFirstFrame(attemptAtEvent, () => {
      clearEntryTimers()
      hideEntryRecovery()
      if (tearCompleted) {
        render()
        finishEntrance()
      } else {
        pendingPlaybackReady = true
      }
    })
  } else if (entered) {
    ending.hidden = true
    setExperienceState('playing')
  }
  updateControls()
})
video.addEventListener('waiting', () => {
  if (!entered || experienceState === 'official') return
  screen.dataset.buffering = ''
  blood.setPaused(true)
  clearTimeout(midBufferingTimer)
  midBufferingTimer = setTimeout(() => {
    if (entered && !video.paused && !video.ended && video.readyState < 3) {
      notice('Stream stalled. You can retry, adjust seek, or switch to a local MP4.')
    }
  }, 5000)
})
video.addEventListener('pause', () => {
  clearTimeout(midBufferingTimer)
  delete screen.dataset.buffering
  if (entered && !video.ended && experienceState !== 'official') setExperienceState('paused')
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
    if (capabilities.canAnalyseAudio) atmosphere.unlock()
  } else video.muted = true
  syncSound()
}
sound.addEventListener('click', toggleSound)

function setVolume(value) {
  video.volume = clamp(value, 1)
  if (video.volume && video.muted) {
    video.muted = false
    if (capabilities.canAnalyseAudio) atmosphere.unlock()
  }
  syncSound()
}
volume.addEventListener('input', () => setVolume(Number(volume.value)))

optionsToggle.addEventListener('click', event => {
  event.stopPropagation()
  setOptionsOpen(controls.dataset.optionsOpen !== 'true')
})
document.addEventListener('click', event => {
  if (controls.dataset.optionsOpen === 'true' && !controlsOptions.contains(event.target) && event.target !== optionsToggle) {
    setOptionsOpen(false)
  }
})
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && controls.dataset.optionsOpen === 'true') {
    setOptionsOpen(false)
    optionsToggle.focus({ preventScroll: true })
  }
})

function showControls() {
  clearTimeout(controlsTimer)
  delete screen.dataset.hideControls
  if (!entered || video.paused || video.ended || scrubbing || controls.dataset.optionsOpen === 'true') return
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
    if (!video.muted && capabilities.canAnalyseAudio) atmosphere.unlock()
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
  atmosphere.setEnabled(enabled && capabilities.canAnalyseAudio)
  atmosphere.setScale(mode === 'subtle' ? 0.55 : 1)
  rain.setEnabled(enabled)
  rain.setScale(mode === 'subtle' ? 0.45 : 1)
  entranceRain.setEnabled(enabled)
  entranceRain.setScale(mode === 'subtle' ? 0.45 : 1)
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
  if (experienceState === 'official') return
  if (performance.now() < replayGuardUntil && video.currentTime < duration() - 1) return
  clearTimeout(scrubTimer)
  scrubTimer = 0
  scrubbing = false
  render()
  clearTimeout(chapterClearTimer)
  clearTimeout(overlayProtectTimer)
  $('chapter-overlay').replaceChildren()
  ending.dataset.hasFrame = String(video.readyState >= 2 && !video.error)
  ending.hidden = false
  setExperienceState('ended')
  clearTimeout(endingRainTimer)
  rain.setIntensity(0.42)
  endingRainTimer = setTimeout(() => {
    if (!ending.hidden) rain.setIntensity(0.14)
  }, 4500)
  if (screen.contains(document.activeElement)) $('replay').focus({ preventScroll: true })
})

async function replay() {
  const attempt = ++replayAttempt
  replayGuardUntil = performance.now() + 450
  clearTimeout(endingRainTimer)
  clearTimeout(chapterClearTimer)
  clearTimeout(overlayProtectTimer)
  clearTimeout(midBufferingTimer)
  clearTimeout(scrubTimer)
  scrubTimer = 0
  scrubbing = false
  pendingTime = null
  $('feedback').hidden = true
  delete screen.dataset.buffering
  delete ending.dataset.hasFrame
  ending.hidden = true
  atmosphere.reset()
  blood.reset()
  if (video.readyState >= 1) video.currentTime = 0
  else pendingTime = 0
  render(0)
  setExperienceState('playing')
  rain.resize()
  rain.setIntensity(chapters[0]?.rain ?? 0)
  if (active === 0 && !$('chapter-overlay').children.length) revealChapter(chapters[0])
  player.focus({ preventScroll: true })
  if (!video.muted && capabilities.canAnalyseAudio) atmosphere.unlock()

  try {
    await video.play()
  } catch (error) {
    if (attempt !== replayAttempt) return
    if (error.name === 'NotAllowedError' && !video.muted) {
      video.muted = true
      syncSound()
      notice('Playback started muted. Use the sound control to listen.')
      try {
        await video.play()
      } catch {
        if (attempt !== replayAttempt) return
        setExperienceState('paused')
        updateControls()
        return
      }
    } else if (error.name === 'AbortError' && entered) {
      await new Promise(resolve => {
        let settled = false
        const done = () => {
          if (settled) return
          settled = true
          clearTimeout(timer)
          video.removeEventListener('seeked', done)
          video.removeEventListener('canplay', done)
          resolve()
        }
        const timer = setTimeout(done, 400)
        video.addEventListener('seeked', done, { once: true })
        video.addEventListener('canplay', done, { once: true })
      })
      if (attempt !== replayAttempt || !entered || !ending.hidden) return
      try {
        await video.play()
      } catch {
        if (attempt !== replayAttempt) return
        setExperienceState(video.paused ? 'paused' : 'playing')
      }
    } else if (video.error) {
      showMediaError()
      return
    } else {
      setExperienceState('error')
      feedback('Playback could not start. Try again.', false)
      return
    }
  }
  if (attempt === replayAttempt && entered && ending.hidden) {
    setExperienceState(video.paused ? 'paused' : 'playing')
    updateControls()
  }
}
$('replay').addEventListener('click', () => { replay() })
for (const link of ending.querySelectorAll('a')) {
  link.addEventListener('click', () => {
    if (document.fullscreenElement === journey) document.exitFullscreen().catch(() => {})
  })
}

window.addEventListener('keydown', event => {
  if (!entered || experienceState === 'official' || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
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

recoverButton.addEventListener('click', () => {
  if (needsFile) fileInput.click()
  else play()
})
recoverOfficial.addEventListener('click', activateOfficialEmbed)
recoverFile.addEventListener('click', () => fileInput.click())

fileInput.addEventListener('change', () => {
  const file = fileInput.files[0]
  if (!file) return
  const previous = objectUrl
  objectUrl = URL.createObjectURL(file)
  const isKnownOriginal = file.size === release.localBytes
  atmosphere.setKnownMedia(isKnownOriginal)
  applyCapabilities('local-direct')
  if (experienceState === 'official') {
    embedHost.replaceChildren()
    embedHost.hidden = true
    embedBar.hidden = true
    entered = false
    delete journey.dataset.entered
  }
  video.src = objectUrl
  if (previous) URL.revokeObjectURL(previous)
  fileInput.value = ''
  $('feedback').hidden = true
  hideEntryRecovery()
  if (entered) play()
  else {
    video.load()
    startExperience(requestedSound, keyboardEntry)
  }
})

$('share').addEventListener('click', async () => {
  const link = new URL(location.href)
  if (entered && capabilities.canPlayDirectVideo && link.protocol !== 'file:') {
    link.searchParams.set('t', video.currentTime.toFixed(1))
  }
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

async function initMediaSource() {
  if (video.getAttribute('src')) {
    initialMediaAvailability = { mode: 'local-direct', sourceUrl: video.getAttribute('src') }
    applyCapabilities('local-direct')
    return initialMediaAvailability
  }
  const detected = await detectInitialMediaAvailability(release)
  initialMediaAvailability = detected
  applyCapabilities(detected.mode)
  if (detected.sourceUrl) {
    video.src = detected.sourceUrl
    atmosphere.setKnownMedia(detected.mode === 'local-direct')
  } else {
    entranceStatus('Local preview clip not bundled in this checkout. Watch the official Divo Music video or choose your local MP4.')
    showEntryRecovery('unavailable')
  }
  return detected
}

const mediaInitPromise = initMediaSource()

applyEffectsMode(effectsMode)
setExperienceState('intro')
runOpeningChoreography()
initCinemaLoader($('cinema-loader')).then(() => warmChapterThumbnails(chapters))
const gateVisibilityObserver = 'IntersectionObserver' in window
  ? new IntersectionObserver(([entry]) => {
      gate.dataset.offscreen = String(!entry.isIntersecting)
    })
  : null
gateVisibilityObserver?.observe(gate)
syncMetadata()
syncSound()
updateControls()

window.addEventListener('pagehide', () => {
  gateVisibilityObserver?.disconnect()
  cancelFirstFrameWait()
  clearIntroTimers()
  clearEntryTimers()
  clearTimeout(noticeTimer)
  clearTimeout(controlsTimer)
  clearTimeout(endingRainTimer)
  clearTimeout(overlayProtectTimer)
  clearTimeout(chapterClearTimer)
  clearTimeout(midBufferingTimer)
  clearTimeout(gateHideTimer)
  clearTimeout(scrubTimer)
  rain.destroy()
  entranceRain.destroy()
  blood.destroy()
  ticket.destroy()
  atmosphere.destroy()
  entranceParallax.destroy()
  releaseParallax?.destroy()
  if (objectUrl) URL.revokeObjectURL(objectUrl)
})
