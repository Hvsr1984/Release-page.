const clamp = (value, min, max) => Math.min(max, Math.max(min, value))

export function createRainSystem(canvas, container, motionQuery, options = {}) {
  if (!canvas || !container) {
    return {
      setIntensity() {},
      pulse() {},
      setScale() {},
      setEnabled() {},
      resize() {},
      destroy() {},
    }
  }
  const { getClipRect = null } = options
  const ctx = canvas.getContext('2d', { alpha: true })
  let width = 0
  let height = 0
  let dpr = 1
  let drops = []
  let intensity = 0
  let scale = 1
  let boost = 0
  let visible = true
  let enabled = true
  let running = false
  let raf = 0
  let lastTime = 0

  function isLowPower() {
    return (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) || Boolean(navigator.connection?.saveData)
  }

  function targetCount() {
    const mobile = width < 760 || matchMedia('(pointer: coarse)').matches
    if (mobile || isLowPower()) return 54
    return Math.round(clamp((width * height) / 11500, 75, 165))
  }

  function makeDrop(randomY = false) {
    const depth = Math.random()
    const near = depth > 0.72
    return {
      x: Math.random() * (width + 140) - 70,
      y: randomY ? Math.random() * height : -20 - Math.random() * 140,
      len: near ? 22 + Math.random() * 20 : 10 + depth * 14,
      speed: near ? 760 + Math.random() * 340 : 380 + depth * 320,
      alpha: near ? 0.2 + Math.random() * 0.2 : 0.07 + depth * 0.12,
      width: near ? 1.25 : 0.75 + depth * 0.35,
      wind: -0.14 - depth * 0.05,
    }
  }

  function resize() {
    if (!ctx) return
    const rect = container.getBoundingClientRect()
    width = Math.max(1, Math.round(rect.width))
    height = Math.max(1, Math.round(rect.height))
    dpr = isLowPower() ? 1 : Math.min(window.devicePixelRatio || 1, 1.5)
    canvas.width = Math.round(width * dpr)
    canvas.height = Math.round(height * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    const count = targetCount()
    if (drops.length > count) drops.length = count
    while (drops.length < count) drops.push(makeDrop(true))
  }

  function clear() {
    if (!ctx) return
    ctx.clearRect(0, 0, width, height)
  }

  function tick(now) {
    raf = 0
    if (!running || !ctx) return
    const dt = lastTime ? Math.min(0.05, (now - lastTime) / 1000) : 1 / 60
    lastTime = now
    boost *= Math.exp(-dt * 7)

    const effective = clamp((intensity + boost * 0.32) * scale, 0, 1)
    const activeCount = Math.max(0, Math.round(drops.length * (0.28 + effective * 0.72)))
    ctx.clearRect(0, 0, width, height)
    const clip = typeof getClipRect === 'function' ? getClipRect(width, height) : null
    if (clip && (clip.width <= 1 || clip.height <= 1)) {
      raf = requestAnimationFrame(tick)
      return
    }
    ctx.save()
    if (clip) {
      ctx.beginPath()
      ctx.rect(clip.x, clip.y, clip.width, clip.height)
      ctx.clip()
    }
    ctx.lineCap = 'round'

    // Batch background and foreground streaks into two draw calls for smooth 60fps rendering
    const farAlpha = 0.14 * (0.45 + effective * 0.75)
    const nearAlpha = 0.3 * (0.45 + effective * 0.75)
    const speedScale = 0.8 + effective * 0.45

    for (let i = 0; i < activeCount; i++) {
      const drop = drops[i]
      const dy = drop.speed * speedScale * dt
      drop.x += dy * drop.wind
      drop.y += dy
      if (drop.y > height + 30 || drop.x < -90) drops[i] = makeDrop(false)
    }

    for (let pass = 0; pass < 2; pass++) {
      ctx.beginPath()
      ctx.strokeStyle = `rgba(216, 228, 234, ${(pass === 0 ? farAlpha : nearAlpha).toFixed(3)})`
      ctx.lineWidth = pass === 0 ? 0.85 : 1.3
      for (let i = 0; i < activeCount; i++) {
        const drop = drops[i]
        if ((pass === 1) !== (drop.width > 1.1)) continue
        ctx.moveTo(drop.x, drop.y)
        ctx.lineTo(drop.x + drop.len * drop.wind, drop.y + drop.len)
      }
      ctx.stroke()
    }
    ctx.restore()
    raf = requestAnimationFrame(tick)
  }

  function sync() {
    const shouldRun = Boolean(ctx) && enabled && !motionQuery.matches && visible && !document.hidden && intensity > 0.01
    if (shouldRun === running) return
    running = shouldRun
    canvas.dataset.active = String(running)
    if (running) {
      if (!width || !height) resize()
      lastTime = 0
      raf = requestAnimationFrame(tick)
    } else {
      cancelAnimationFrame(raf)
      raf = 0
      clear()
    }
  }

  const resizeObserver = 'ResizeObserver' in window ? new ResizeObserver(resize) : null
  if (resizeObserver) resizeObserver.observe(container)
  else window.addEventListener('resize', resize, { passive: true })

  const visibilityObserver = 'IntersectionObserver' in window
    ? new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting
        sync()
      })
    : null
  visibilityObserver?.observe(container)

  document.addEventListener('visibilitychange', sync)
  motionQuery.addEventListener('change', sync)

  return {
    setIntensity(value) {
      intensity = clamp(value, 0, 1)
      sync()
    },
    pulse(value) {
      boost = Math.max(boost, clamp(value, 0, 1))
    },
    setScale(value) {
      scale = clamp(value, 0, 1)
    },
    setEnabled(value) {
      enabled = Boolean(value)
      sync()
    },
    resize,
    destroy() {
      intensity = 0
      sync()
      resizeObserver?.disconnect()
      if (!resizeObserver) window.removeEventListener('resize', resize)
      visibilityObserver?.disconnect()
      document.removeEventListener('visibilitychange', sync)
      motionQuery.removeEventListener('change', sync)
    },
  }
}
