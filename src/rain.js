const clamp = (value, min, max) => Math.min(max, Math.max(min, value))

export function createRainSystem(canvas, container, motionQuery) {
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

  function targetCount() {
    const mobile = width < 760 || matchMedia('(pointer: coarse)').matches
    const lowPower = (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) || navigator.connection?.saveData
    if (mobile || lowPower) return 54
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
    dpr = Math.min(window.devicePixelRatio || 1, 1.5)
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
    ctx.lineCap = 'round'

    for (let i = 0; i < activeCount; i++) {
      const drop = drops[i]
      const speedScale = 0.8 + effective * 0.45
      const dy = drop.speed * speedScale * dt
      const dx = dy * drop.wind
      drop.x += dx
      drop.y += dy
      if (drop.y > height + 30 || drop.x < -90) {
        const fresh = makeDrop(false)
        drops[i] = fresh
        continue
      }
      const alpha = drop.alpha * (0.45 + effective * 0.75)
      ctx.strokeStyle = `rgba(216, 228, 234, ${alpha.toFixed(3)})`
      ctx.lineWidth = drop.width
      ctx.beginPath()
      ctx.moveTo(drop.x, drop.y)
      ctx.lineTo(drop.x + drop.len * drop.wind, drop.y + drop.len)
      ctx.stroke()
    }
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

  if ('ResizeObserver' in window) {
    new ResizeObserver(resize).observe(container)
  } else {
    window.addEventListener('resize', resize, { passive: true })
  }

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      sync()
    }).observe(container)
  }

  document.addEventListener('visibilitychange', sync)
  motionQuery.addEventListener('change', sync)
  resize()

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
    destroy() {
      intensity = 0
      sync()
    },
  }
}
