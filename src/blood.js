const clamp = (value, min, max) => Math.min(max, Math.max(min, value))
const rand = (min, max) => min + Math.random() * (max - min)

const DEFAULT_PALETTE = ['#38080D', '#650D16', '#8C1522', '#B52A35']

/**
 * Pooled Canvas 2D audio-reactive blood splatter and crimson mist engine.
 * Keeps effects inside protected outer frame margins and halts rendering
 * when paused, hidden, offscreen, or under reduced-motion preferences.
 */
export function createBloodSystem(canvas, container, motionQuery, config = {}) {
  const ctx = canvas?.getContext('2d', { alpha: true })
  const palette = config.palette || DEFAULT_PALETTE
  const maxSplatters = config.maxActiveSplatters ?? 5
  const maxDroplets = config.maxDroplets ?? 72
  const maxMists = config.maxMists ?? 10
  const margin = config.protectedMargin?.outerEdgeRatio ?? 0.17

  const splatters = Array.from({ length: maxSplatters }, () => ({
    active: false,
    x: 0, y: 0, angle: 0, radius: 0,
    age: 0, life: 1, opacity: 0,
    color: palette[1], core: palette[0],
    blobs: Array.from({ length: 6 }, () => ({ ox: 0, oy: 0, rx: 1, ry: 1, rot: 0 })),
    blobCount: 4,
    tendrils: Array.from({ length: 4 }, () => ({ angle: 0, len: 1, width: 2 })),
    tendrilCount: 3,
    driftY: 0,
  }))

  const droplets = Array.from({ length: maxDroplets }, () => ({
    active: false,
    x: 0, y: 0, vx: 0, vy: 0,
    size: 2, length: 4,
    age: 0, life: 1, opacity: 0,
    color: palette[2],
    streak: false,
  }))

  const mists = Array.from({ length: maxMists }, () => ({
    active: false,
    x: 0, y: 0, radius: 80,
    age: 0, life: 1, opacity: 0,
    color: palette[0],
  }))

  let width = 0
  let height = 0
  let dpr = 1
  let visible = true
  let mode = 'cinematic' // 'off' | 'subtle' | 'cinematic'
  let playing = false
  let running = false
  let overlayProtected = false
  let windBias = 0
  let raf = 0
  let lastNow = 0

  function isMobile() {
    return width < 760 || matchMedia('(pointer: coarse)').matches
  }

  function resize() {
    if (!ctx || !container) return
    const rect = container.getBoundingClientRect()
    width = Math.max(1, Math.round(rect.width))
    height = Math.max(1, Math.round(rect.height))
    const lowPower = (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) || Boolean(navigator.connection?.saveData)
    dpr = lowPower ? 1 : Math.min(window.devicePixelRatio || 1, 1.5)
    canvas.width = Math.round(width * dpr)
    canvas.height = Math.round(height * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  }

  function hasActiveParticles() {
    return splatters.some(s => s.active) || droplets.some(d => d.active) || mists.some(m => m.active)
  }

  function clearAll() {
    for (const s of splatters) s.active = false
    for (const d of droplets) d.active = false
    for (const m of mists) m.active = false
    if (ctx) ctx.clearRect(0, 0, width, height)
    canvas.dataset.active = 'false'
  }

  function pickOrigin(preferCorner = false) {
    const mobile = isMobile()
    const edgeX = width * (mobile ? 0.14 : margin)
    const topSafe = height * (overlayProtected ? 0.30 : 0.16)
    const bottomSafe = height * 0.82
    const candidates = preferCorner
      ? [
          ...(overlayProtected ? [] : [{ x: rand(12, edgeX * 0.72), y: rand(14, height * 0.2), dir: 0.55 }]),
          { x: rand(width - edgeX * 0.72, width - 12), y: rand(14, height * 0.22), dir: 2.55 },
          { x: rand(14, edgeX * 0.76), y: rand(height * 0.64, bottomSafe), dir: -0.45 },
          { x: rand(width - edgeX * 0.76, width - 14), y: rand(height * 0.62, bottomSafe), dir: -2.65 },
        ]
      : [
          { x: rand(8, edgeX * 0.72), y: rand(topSafe, bottomSafe), dir: rand(-0.45, 0.55) },
          { x: rand(width - edgeX * 0.72, width - 8), y: rand(topSafe * 0.65, bottomSafe), dir: rand(2.55, 3.65) },
          { x: rand(width * 0.16, width * 0.84), y: rand(bottomSafe - height * 0.08, height * 0.85), dir: rand(-2.2, -0.95) },
          ...(overlayProtected ? [] : [{ x: rand(width * 0.56, width * 0.88), y: rand(10, height * 0.14), dir: rand(1.1, 2.0) }]),
        ]
    return candidates[Math.floor(Math.random() * candidates.length)]
  }

  function spawnMist(x, y, radius, opacity, lifeMs) {
    const slot = mists.find(m => !m.active)
    if (!slot) return
    slot.active = true
    slot.x = x
    slot.y = y
    slot.radius = radius
    slot.age = 0
    slot.life = lifeMs / 1000
    slot.opacity = opacity
    slot.color = Math.random() > 0.4 ? palette[0] : palette[1]
  }

  function spawnDroplet(x, y, angle, speed, size, lifeMs, streak = false) {
    const mobileCap = isMobile() ? Math.floor(maxDroplets * 0.5) : maxDroplets
    let activeCount = 0
    let slot = null
    for (let i = 0; i < droplets.length; i++) {
      if (droplets[i].active) activeCount++
      else if (!slot) slot = droplets[i]
    }
    if (!slot || activeCount >= mobileCap) return
    slot.active = true
    slot.x = x
    slot.y = y
    slot.vx = Math.cos(angle) * speed
    slot.vy = Math.sin(angle) * speed
    slot.size = size
    slot.length = streak ? size * rand(4.5, 9) : size * rand(1.4, 2.6)
    slot.age = 0
    slot.life = lifeMs / 1000
    slot.opacity = rand(0.45, 0.85)
    slot.color = palette[Math.floor(rand(1, palette.length))]
    slot.streak = streak
  }

  function spawnSplatter(level, chapterProfile = {}, strength = 0.7) {
    if (mode === 'off' || motionQuery.matches || !playing || document.hidden || !width) return
    const maxLevel = mode === 'subtle' ? 1 : (chapterProfile.maxLevel ?? 3)
    const effectiveLevel = Math.min(level, maxLevel)
    const scaleBias = (mode === 'subtle' ? 0.58 : 1) * (isMobile() ? 0.74 : 1) * (0.78 + strength * 0.32)

    if (effectiveLevel === 1) {
      const origin = pickOrigin(false)
      spawnMist(origin.x, origin.y, rand(46, 86) * scaleBias, rand(0.1, 0.18), rand(520, 880))
      const count = isMobile() ? 2 : 4
      for (let i = 0; i < count; i++) {
        spawnDroplet(
          origin.x + rand(-18, 18),
          origin.y + rand(-18, 18),
          origin.dir + rand(-0.7, 0.7),
          rand(28, 72),
          rand(1.1, 2.2),
          rand(420, 760),
          false,
        )
      }
      sync()
      return
    }

    const activeLimit = isMobile() ? Math.min(3, maxSplatters) : maxSplatters
    let activeSplatters = 0
    let slot = null
    for (const s of splatters) {
      if (s.active) activeSplatters++
      else if (!slot) slot = s
    }

    const isCinematic = effectiveLevel >= 3
    const origin = pickOrigin(isCinematic)
    const [minLife, maxLife] = isCinematic
      ? (config.lifetimes?.level3 || [1550, 2350])
      : (config.lifetimes?.level2 || [680, 1320])

    if (slot && activeSplatters < activeLimit) {
      const blobCount = isCinematic ? 6 : 4
      const tendrilCount = isCinematic ? 4 : 2
      slot.active = true
      slot.x = origin.x
      slot.y = origin.y
      slot.angle = origin.dir + rand(-0.35, 0.35)
      slot.radius = (isCinematic ? rand(26, 44) : rand(14, 24)) * scaleBias
      slot.age = 0
      slot.life = rand(minLife, maxLife) / 1000
      slot.opacity = isCinematic ? rand(0.52, 0.72) : rand(0.4, 0.6)
      slot.color = isCinematic ? palette[1] : palette[2]
      slot.core = palette[0]
      slot.blobCount = blobCount
      slot.tendrilCount = tendrilCount
      slot.driftY = isCinematic ? rand(7, 16) : rand(4, 10)
      for (let i = 0; i < blobCount; i++) {
        const b = slot.blobs[i]
        const spread = i === 0 ? 0.15 : 0.95
        b.ox = rand(-0.65, 0.85) * spread
        b.oy = rand(-0.65, 0.65) * spread
        b.rx = i === 0 ? rand(0.55, 0.85) : rand(0.24, 0.58)
        b.ry = i === 0 ? rand(0.32, 0.56) : rand(0.16, 0.42)
        b.rot = rand(-0.9, 0.9)
      }
      for (let i = 0; i < tendrilCount; i++) {
        const t = slot.tendrils[i]
        t.angle = rand(-0.75, 0.75)
        t.len = rand(1.1, 2.2)
        t.width = rand(1.4, 3.4) * scaleBias
      }
    }

    if (isCinematic) {
      spawnMist(origin.x, origin.y, rand(85, 135) * scaleBias, rand(0.15, 0.24), rand(1300, 2100))
    }

    const dropCount = isCinematic ? (isMobile() ? 10 : 18) : (isMobile() ? 6 : 11)
    for (let i = 0; i < dropCount; i++) {
      const spread = isCinematic ? 1.25 : 0.9
      const streak = windBias > 0.3 && Math.random() > 0.4
      spawnDroplet(
        origin.x + rand(-18, 18),
        origin.y + rand(-18, 18),
        origin.dir + rand(-spread, spread),
        rand(isCinematic ? 75 : 48, isCinematic ? 235 : 145) * scaleBias,
        rand(0.9, isCinematic ? 3.2 : 2.3),
        rand(minLife * 0.72, maxLife * 0.96),
        streak,
      )
    }
    sync()
  }

  function drawSplatter(s, dt) {
    s.age += dt
    if (s.age >= s.life) { s.active = false; return }
    const progress = s.age / s.life
    const expand = progress < 0.08
      ? 0.35 + 0.65 * (1 - Math.pow(1 - progress / 0.08, 4))
      : 1 + progress * 0.04
    const fade = progress < 0.06
      ? progress / 0.06
      : progress > 0.45
        ? Math.pow(1 - (progress - 0.45) / 0.55, 1.55)
        : 1

    const alpha = s.opacity * clamp(fade, 0, 1)
    if (alpha <= 0.01) return

    const r = s.radius * expand
    const y = s.y + s.driftY * Math.pow(progress, 1.2)
    ctx.save()
    ctx.translate(s.x, y)
    ctx.rotate(s.angle)

    // Tapered directional splash streaks
    ctx.globalAlpha = alpha * 0.88
    ctx.fillStyle = s.color
    for (let i = 0; i < s.tendrilCount; i++) {
      const t = s.tendrils[i]
      const len = r * t.len
      const hw = t.width * 0.5
      ctx.save()
      ctx.rotate(t.angle)
      ctx.beginPath()
      ctx.moveTo(0, -hw)
      ctx.quadraticCurveTo(len * 0.55, -hw * 0.3, len, 0)
      ctx.quadraticCurveTo(len * 0.55, hw * 0.3, 0, hw)
      ctx.closePath()
      ctx.fill()
      ctx.restore()
    }

    // Irregular overlapping organic splash blobs
    ctx.globalAlpha = alpha
    for (let i = 0; i < s.blobCount; i++) {
      const b = s.blobs[i]
      ctx.save()
      ctx.translate(b.ox * r, b.oy * r)
      ctx.rotate(b.rot)
      ctx.fillStyle = i < 2 ? s.core : s.color
      ctx.beginPath()
      ctx.ellipse(0, 0, b.rx * r, b.ry * r, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }
    ctx.restore()
  }

  function tick(now) {
    raf = 0
    if (!running || !ctx) return
    const dt = lastNow ? Math.min(0.05, (now - lastNow) / 1000) : 1 / 60
    lastNow = now

    ctx.clearRect(0, 0, width, height)

    for (const m of mists) {
      if (!m.active) continue
      m.age += dt
      if (m.age >= m.life) { m.active = false; continue }
      const p = m.age / m.life
      const alpha = m.opacity * (p < 0.15 ? p / 0.15 : Math.pow(1 - (p - 0.15) / 0.85, 1.5))
      const grad = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, m.radius * (0.9 + p * 0.25))
      grad.addColorStop(0, `rgba(101, 13, 22, ${alpha.toFixed(3)})`)
      grad.addColorStop(0.55, `rgba(56, 8, 13, ${(alpha * 0.45).toFixed(3)})`)
      grad.addColorStop(1, 'rgba(56, 8, 13, 0)')
      ctx.fillStyle = grad
      ctx.beginPath()
      ctx.arc(m.x, m.y, m.radius * (0.9 + p * 0.25), 0, Math.PI * 2)
      ctx.fill()
    }

    for (const s of splatters) {
      if (s.active) drawSplatter(s, dt)
    }

    const gravity = 82 + windBias * 46
    const windX = -windBias * 75
    for (const d of droplets) {
      if (!d.active) continue
      d.age += dt
      if (d.age >= d.life) { d.active = false; continue }
      const drag = Math.exp(-dt * 3.8)
      d.vx = d.vx * drag + windX * dt
      d.vy = d.vy * drag + gravity * dt
      d.x += d.vx * dt
      d.y += d.vy * dt
      const p = d.age / d.life
      const alpha = d.opacity * (p < 0.08 ? p / 0.08 : Math.pow(1 - p, 1.35))
      if (alpha <= 0.01) continue

      ctx.save()
      ctx.globalAlpha = alpha
      if (d.streak) {
        ctx.strokeStyle = d.color
        ctx.lineWidth = Math.max(1, d.size * 0.55)
        ctx.lineCap = 'round'
        ctx.beginPath()
        ctx.moveTo(d.x, d.y)
        ctx.lineTo(d.x - d.vx * 0.035, d.y - d.length)
        ctx.stroke()
      } else {
        ctx.fillStyle = d.color
        ctx.beginPath()
        ctx.ellipse(d.x, d.y, d.size * 0.72, d.size, Math.atan2(d.vy, d.vx), 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.restore()
    }

    if (hasActiveParticles()) {
      raf = requestAnimationFrame(tick)
    } else {
      running = false
      canvas.dataset.active = 'false'
    }
  }

  function sync() {
    const shouldRun = Boolean(ctx) && mode !== 'off' && !motionQuery.matches &&
      visible && !document.hidden && playing && hasActiveParticles()
    if (shouldRun === running) return
    running = shouldRun
    canvas.dataset.active = String(running)
    if (running) {
      if (!width || !height) resize()
      lastNow = 0
      raf = requestAnimationFrame(tick)
    } else {
      cancelAnimationFrame(raf)
      raf = 0
    }
  }

  const onVisibility = () => {
    if (document.hidden) clearAll()
    sync()
  }
  const onMotion = () => {
    if (motionQuery.matches) clearAll()
    sync()
  }

  const resizeObserver = 'ResizeObserver' in window ? new ResizeObserver(resize) : null
  if (resizeObserver && container) resizeObserver.observe(container)
  else window.addEventListener('resize', resize, { passive: true })

  const visibilityObserver = 'IntersectionObserver' in window && container
    ? new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting
        sync()
      })
    : null
  visibilityObserver?.observe(container)

  document.addEventListener('visibilitychange', onVisibility)
  motionQuery.addEventListener('change', onMotion)

  return {
    trigger(level, chapterProfile, strength) {
      spawnSplatter(level, chapterProfile, strength)
    },
    setMode(nextMode) {
      mode = nextMode
      if (mode === 'off') clearAll()
      sync()
    },
    setPlaying(value) {
      playing = Boolean(value)
      if (!playing) clearAll()
      sync()
    },
    setPaused(paused) {
      if (paused) {
        cancelAnimationFrame(raf)
        raf = 0
        running = false
      } else {
        lastNow = 0
        sync()
      }
    },
    setWind(value) {
      windBias = clamp(value || 0, 0, 1)
    },
    setOverlayProtected(value) {
      overlayProtected = Boolean(value)
    },
    reset() {
      clearAll()
    },
    destroy() {
      playing = false
      clearAll()
      resizeObserver?.disconnect()
      visibilityObserver?.disconnect()
      document.removeEventListener('visibilitychange', onVisibility)
      motionQuery.removeEventListener('change', onMotion)
    },
  }
}
