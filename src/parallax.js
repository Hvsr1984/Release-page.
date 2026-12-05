export function createParallax(target, motionQuery) {
  const finePointer = matchMedia('(pointer: fine)')
  let targetX = 0
  let targetY = 0
  let currentX = 0
  let currentY = 0
  let enabled = true
  let raf = 0

  function isActive() {
    return enabled && finePointer.matches && !motionQuery.matches && window.innerWidth >= 760 && !document.hidden
  }

  function write(x, y) {
    target.style.setProperty('--px', x.toFixed(4))
    target.style.setProperty('--py', y.toFixed(4))
  }

  function step() {
    raf = 0
    if (!isActive()) {
      currentX = 0
      currentY = 0
      write(0, 0)
      return
    }
    currentX += (targetX - currentX) * 0.075
    currentY += (targetY - currentY) * 0.075
    write(currentX, currentY)
    if (Math.abs(targetX - currentX) > 0.0008 || Math.abs(targetY - currentY) > 0.0008) {
      raf = requestAnimationFrame(step)
    }
  }

  function start() {
    if (!raf && isActive()) raf = requestAnimationFrame(step)
  }

  function onMove(event) {
    if (!isActive()) return
    const rect = target.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1
    const ny = ((event.clientY - rect.top) / rect.height) * 2 - 1
    targetX = Math.max(-1, Math.min(1, nx))
    targetY = Math.max(-1, Math.min(1, ny))
    start()
  }

  function reset() {
    targetX = 0
    targetY = 0
    start()
  }

  const onMediaChange = () => { if (!isActive()) reset() }
  target.addEventListener('pointermove', onMove, { passive: true })
  target.addEventListener('pointerleave', reset, { passive: true })
  motionQuery.addEventListener('change', onMediaChange)
  finePointer.addEventListener('change', onMediaChange)

  return {
    setEnabled(value) {
      enabled = Boolean(value)
      if (!enabled) {
        cancelAnimationFrame(raf)
        raf = 0
        currentX = 0
        currentY = 0
        targetX = 0
        targetY = 0
        write(0, 0)
      }
    },
    reset,
    destroy() {
      this.setEnabled(false)
      target.removeEventListener('pointermove', onMove)
      target.removeEventListener('pointerleave', reset)
      motionQuery.removeEventListener('change', onMediaChange)
      finePointer.removeEventListener('change', onMediaChange)
    },
  }
}
