import { songCredits, filmCredits } from './release.js'

export function initSite() {
  for (const [id, entries] of [['song-credits', songCredits], ['film-credits', filmCredits]]) {
    const fragment = document.createDocumentFragment()
    for (const [role, name] of entries) {
      const row = document.createElement('div')
      const term = document.createElement('dt')
      const definition = document.createElement('dd')
      term.textContent = role
      definition.textContent = name
      row.append(term, definition)
      fragment.append(row)
    }
    document.getElementById(id).append(fragment)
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
    document.body.classList.toggle('in-editorial', index > 0)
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
