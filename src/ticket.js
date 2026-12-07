const clamp = (value, min, max) => Math.min(max, Math.max(min, value))
const rand = (min, max) => min + Math.random() * (max - min)

/**
 * Plays a brief procedural paper-tear noise burst through an existing AudioContext.
 * Used only on unmuted ticket activation; never creates a second AudioContext.
 */
function playTearSound(audioContext) {
  if (!audioContext || audioContext.state !== 'running') return
  try {
    const duration = 0.17
    const length = Math.floor(audioContext.sampleRate * duration)
    const buffer = audioContext.createBuffer(1, length, audioContext.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < length; i++) {
      const t = i / length
      const envelope = Math.sin(Math.min(1, t * 6) * (Math.PI / 2)) * Math.pow(1 - t, 1.8)
      const flutter = 0.65 + 0.35 * Math.sin(t * 95)
      data[i] = (Math.random() * 2 - 1) * envelope * flutter
    }
    const source = audioContext.createBufferSource()
    source.buffer = buffer
    const filter = audioContext.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.setValueAtTime(1950, audioContext.currentTime)
    filter.frequency.exponentialRampToValueAtTime(820, audioContext.currentTime + duration)
    filter.Q.value = 1.4
    const gain = audioContext.createGain()
    gain.gain.setValueAtTime(0.055, audioContext.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + duration)
    source.connect(filter)
    filter.connect(gain)
    gain.connect(audioContext.destination)
    source.start()
  } catch {
    // Silent fallback if audio graph rejects synthetic buffer
  }
}

/**
 * Interactive Blood Ink × Cinema Ticket controller.
 * Manages magnetic hover, sequential perforation tear choreography,
 * temporary paper-fiber particles, reduced-motion fallback, and cleanup.
 */
export function createCinemaTicket(button, particleCanvas, motionQuery, config = {}) {
  const stage = button.closest('.ticket-stage') || button.parentElement
  const perfSegments = [...button.querySelectorAll('.perf-segment')]
  const ctx = particleCanvas?.getContext('2d', { alpha: true })
  const finePointer = matchMedia('(pointer: fine)')

  const tearDuration = config.tearDurationMs ?? 750
  const maxParticles = config.particleCountDesktop ?? 16
  const mobileParticles = config.particleCountMobile ?? 8
  const magneticMax = config.magneticMaxPx ?? 3
  const bodyMotion = config.bodyMotion || { x: -42, y: 18, rotate: -11 }
  const stubMotion = config.stubMotion || { x: 38, y: -16, rotate: 16 }

  button.style.setProperty('--ticket-body-x', `${bodyMotion.x}px`)
  button.style.setProperty('--ticket-body-y', `${bodyMotion.y}px`)
  button.style.setProperty('--ticket-body-rot', `${bodyMotion.rotate}deg`)
  button.style.setProperty('--ticket-stub-x', `${stubMotion.x}px`)
  button.style.setProperty('--ticket-stub-y', `${stubMotion.y}px`)
  button.style.setProperty('--ticket-stub-rot', `${stubMotion.rotate}deg`)

  const particles = Array.from({ length: maxParticles }, () => ({
    active: false,
    x: 0, y: 0, vx: 0, vy: 0,
    w: 4, h: 3, angle: 0, spin: 0,
    age: 0, life: 0.6, color: '#DFD7C5',
  }))

  let state = 'idle' // 'idle' | 'tearing' | 'torn'
  let raf = 0
  let lastNow = 0
  let width = 0
  let height = 0
  let dpr = 1
  const timers = []

  function clearTimers() {
    while (timers.length) clearTimeout(timers.pop())
  }

  function resizeCanvas() {
    if (!ctx || !stage) return
    const rect = stage.getBoundingClientRect()
    width = Math.max(1, Math.round(rect.width))
    height = Math.max(1, Math.round(rect.height))
    dpr = Math.min(window.devicePixelRatio || 1, 1.5)
    particleCanvas.width = Math.round(width * dpr)
    particleCanvas.height = Math.round(height * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  }

  function spawnPaperParticles() {
    if (!ctx || motionQuery.matches) return
    resizeCanvas()
    const btnRect = button.getBoundingClientRect()
    const stageRect = stage.getBoundingClientRect()
    const seamX = (btnRect.left - stageRect.left) + btnRect.width * 0.77
    const seamTop = btnRect.top - stageRect.top
    const seamHeight = btnRect.height
    const count = window.innerWidth < 760 ? mobileParticles : maxParticles
    const palette = ['#DFD7C5', '#EDE5D4', '#C4B7A3', '#76151E', '#650D16']

    for (let i = 0; i < count; i++) {
      const p = particles[i]
      const side = i % 2 === 0 ? -1 : 1
      p.active = true
      p.x = seamX + rand(-3, 3)
      p.y = seamTop + (i / Math.max(1, count - 1)) * seamHeight + rand(-4, 4)
      p.vx = side * rand(22, 76) + rand(-12, 12)
      p.vy = rand(-48, 24)
      p.w = rand(2.5, 6.2)
      p.h = rand(1.6, 3.8)
      p.angle = rand(0, Math.PI * 2)
      p.spin = side * rand(2.5, 8.5)
      p.age = 0
      p.life = rand(0.38, 0.68)
      p.color = palette[i % 5 === 0 ? 3 : i % 7 === 0 ? 4 : i % 3]
    }
    if (!raf) {
      lastNow = 0
      raf = requestAnimationFrame(tickParticles)
    }
  }

  function tickParticles(now) {
    raf = 0
    if (!ctx) return
    const dt = lastNow ? Math.min(0.05, (now - lastNow) / 1000) : 1 / 60
    lastNow = now
    ctx.clearRect(0, 0, width, height)

    let anyAlive = false
    for (const p of particles) {
      if (!p.active) continue
      p.age += dt
      if (p.age >= p.life) {
        p.active = false
        continue
      }
      anyAlive = true
      p.vy += 175 * dt
      p.vx *= Math.exp(-dt * 2.4)
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.angle += p.spin * dt
      const progress = p.age / p.life
      const alpha = progress < 0.15 ? 1 : Math.pow(1 - (progress - 0.15) / 0.85, 1.4)

      ctx.save()
      ctx.translate(p.x, p.y)
      ctx.rotate(p.angle)
      ctx.globalAlpha = clamp(alpha, 0, 1)
      ctx.fillStyle = p.color
      ctx.fillRect(-p.w * 0.5, -p.h * 0.5, p.w, p.h)
      ctx.restore()
    }

    if (anyAlive) raf = requestAnimationFrame(tickParticles)
    else ctx.clearRect(0, 0, width, height)
  }

  function clearParticles() {
    cancelAnimationFrame(raf)
    raf = 0
    for (const p of particles) p.active = false
    if (ctx) ctx.clearRect(0, 0, width, height)
  }

  function setHover(active) {
    if (state !== 'idle') return
    button.classList.toggle('is-inked', active)
  }

  function onPointerMove(event) {
    if (state !== 'idle' || !finePointer.matches || motionQuery.matches || window.innerWidth < 760) return
    const rect = button.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1
    const ny = ((event.clientY - rect.top) / rect.height) * 2 - 1
    button.style.setProperty('--mx', `${(clamp(nx, -1, 1) * magneticMax).toFixed(2)}px`)
    button.style.setProperty('--my', `${(clamp(ny, -1, 1) * magneticMax).toFixed(2)}px`)
  }

  function resetMagnet() {
    button.style.setProperty('--mx', '0px')
    button.style.setProperty('--my', '0px')
    setHover(false)
  }

  button.addEventListener('pointerenter', () => setHover(true))
  button.addEventListener('pointermove', onPointerMove, { passive: true })
  button.addEventListener('pointerleave', resetMagnet)
  button.addEventListener('focus', () => setHover(true))
  button.addEventListener('blur', () => setHover(false))

  function triggerTear({ playSound = false, getAudioContext = null } = {}) {
    if (state !== 'idle') return Promise.resolve()
    clearTimers()
    state = 'tearing'
    resetMagnet()
    button.dataset.tear = 'press'
    button.classList.add('is-inked')

    if (motionQuery.matches) {
      button.dataset.tear = 'reduced'
      return new Promise(resolve => {
        timers.push(setTimeout(() => {
          state = 'torn'
          button.dataset.tear = 'torn'
          resolve()
        }, 180))
      })
    }

    if (playSound && getAudioContext) {
      timers.push(setTimeout(() => playTearSound(getAudioContext()), 35))
    }

    const step = (ratio, fn) => timers.push(setTimeout(fn, Math.round(tearDuration * ratio)))
    return new Promise(resolve => {
      // Phase B (~13%): sequential perforation break + paper fragments
      step(0.13, () => {
        button.dataset.tear = 'perforating'
        perfSegments.forEach((seg, index) => {
          seg.style.transitionDelay = `${index * 14}ms`
        })
        spawnPaperParticles()
      })

      // Phase C (~38%): physical body & stub separation right along jagged teeth
      step(0.38, () => {
        button.dataset.tear = 'separating'
      })

      // Phase D (~72%): dissolving into reveal
      step(0.72, () => {
        button.dataset.tear = 'dissolving'
      })

      timers.push(setTimeout(() => {
        state = 'torn'
        button.dataset.tear = 'torn'
        clearParticles()
        resolve()
      }, tearDuration))
    })
  }

  function reset() {
    clearTimers()
    clearParticles()
    state = 'idle'
    delete button.dataset.tear
    button.classList.remove('is-inked')
    perfSegments.forEach(seg => { seg.style.transitionDelay = '' })
    resetMagnet()
  }

  function destroy() {
    clearTimers()
    clearParticles()
    button.removeEventListener('pointermove', onPointerMove)
    button.removeEventListener('pointerleave', resetMagnet)
  }

  return {
    triggerTear,
    reset,
    destroy,
    getState: () => state,
  }
}
