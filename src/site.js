import { songCredits, filmCredits } from './release.js'

export function initSite() {
  for (const [id, entries] of [['song-credits', songCredits], ['film-credits', filmCredits]]) {
    const fragment = document.createDocumentFragment()
    entries.forEach(([role, name], index) => {
      const row = document.createElement('div')
      row.style.setProperty('--row-index', String(Math.min(index, 12)))
      const term = document.createElement('dt')
      const definition = document.createElement('dd')
      term.textContent = role
      definition.textContent = name
      row.append(term, definition)
      fragment.append(row)
    })
    document.getElementById(id).append(fragment)
  }

  const viewer = document.getElementById('artwork-viewer')
  const openViewer = document.getElementById('open-artwork')
  const closeViewer = document.getElementById('close-artwork')
  if (viewer && openViewer && closeViewer) {
    openViewer.addEventListener('click', () => {
      if (typeof viewer.showModal === 'function') {
        if (!viewer.open) viewer.showModal()
      } else {
        viewer.setAttribute('open', '')
      }
      closeViewer.focus({ preventScroll: true })
    })
    closeViewer.addEventListener('click', () => {
      if (typeof viewer.close === 'function') viewer.close()
      else viewer.removeAttribute('open')
    })
    viewer.addEventListener('click', event => {
      if (event.target === viewer && typeof viewer.close === 'function') viewer.close()
    })
    viewer.addEventListener('close', () => {
      openViewer.focus({ preventScroll: true })
    })
  }

  if (!('IntersectionObserver' in window)) return
  const links = [...document.querySelectorAll('.site-header nav a')]
  const sections = links.map(link => document.querySelector(link.hash))
  let frame = 0
  let previous = -1
  function updateNav() {
    frame = 0
    const threshold = Math.min(210, innerHeight * .24)
    const index = Math.max(0, sections.findLastIndex(section => section.getBoundingClientRect().top <= threshold))
    if (index === previous) return
    previous = index
    links.forEach((link, current) => {
      if (current === index) link.setAttribute('aria-current', 'location')
      else link.removeAttribute('aria-current')
    })
    document.body.classList.toggle('in-editorial', index > 0 || window.scrollY > 40)
  }
  function queueNavUpdate() {
    if (!frame) frame = requestAnimationFrame(updateNav)
  }
  window.addEventListener('scroll', queueNavUpdate, { passive: true })
  window.addEventListener('resize', queueNavUpdate)
  updateNav()

  const reveal = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue
      entry.target.classList.add('entered-section')
      reveal.unobserve(entry.target)
    }
  }, { threshold: .12 })
  document.querySelectorAll('.content-section').forEach(section => reveal.observe(section))
}
