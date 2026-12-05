import { formatClock, releaseConfig } from './release.js'

function renderKeyValueRows(container, entries, stagger = false) {
  if (!container) return
  const fragment = document.createDocumentFragment()
  entries.forEach(([role, name], index) => {
    const row = document.createElement('div')
    if (stagger) row.style.setProperty('--row-index', String(Math.min(index, 12)))
    const term = document.createElement('dt')
    const definition = document.createElement('dd')
    term.textContent = role
    definition.textContent = name
    row.append(term, definition)
    fragment.append(row)
  })
  container.replaceChildren(fragment)
}

function hydrateChapterStrip(chapters) {
  const strip = document.querySelector('.chapter-strip')
  if (!strip) return
  strip.style.gridTemplateColumns = `repeat(${Math.max(1, chapters.length)}, minmax(0, 1fr))`
  const existing = [...strip.querySelectorAll('[data-cue]')]
  if (existing.length === chapters.length) {
    existing.forEach((button, index) => {
      const chapter = chapters[index]
      const time = button.querySelector('.cue-time')
      const title = button.querySelector('span:last-child')
      button.title = `Jump to ${chapter.label} (Key ${index + 1})`
      if (time) time.innerHTML = `<span aria-hidden="true">${chapter.numeral}</span> ${formatClock(chapter.at)}`
      if (title) title.textContent = chapter.label
    })
    return
  }
  const fragment = document.createDocumentFragment()
  chapters.forEach((chapter, index) => {
    const button = document.createElement('button')
    button.className = 'chapter'
    button.type = 'button'
    button.dataset.cue = String(index)
    button.title = `Jump to ${chapter.label} (Key ${index + 1})`
    if (index === 0) button.setAttribute('aria-current', 'step')
    const time = document.createElement('span')
    time.className = 'cue-time'
    const num = document.createElement('span')
    num.setAttribute('aria-hidden', 'true')
    num.textContent = chapter.numeral
    time.append(num, ' ' + formatClock(chapter.at))
    const label = document.createElement('span')
    label.textContent = chapter.label
    button.append(time, label)
    fragment.append(button)
  })
  strip.replaceChildren(fragment)
}

export function initSite(config = releaseConfig) {
  hydrateChapterStrip(config.chapters)
  renderKeyValueRows(document.querySelector('.release-facts'), config.facts)
  renderKeyValueRows(document.getElementById('song-credits'), config.songCredits, true)
  renderKeyValueRows(document.getElementById('film-credits'), config.filmCredits, true)

  const linksContainer = document.querySelector('.release-links')
  if (linksContainer && config.links?.length) {
    const linkFragment = document.createDocumentFragment()
    for (const item of config.links) {
      const anchor = document.createElement('a')
      anchor.className = 'stream-link'
      anchor.href = item.href
      anchor.target = '_blank'
      anchor.rel = 'noopener noreferrer'
      anchor.textContent = item.label + ' '
      const arrow = document.createElement('span')
      arrow.setAttribute('aria-hidden', 'true')
      arrow.innerHTML = '&#8599;'
      anchor.append(arrow)
      linkFragment.append(anchor)
    }
    linksContainer.replaceChildren(linkFragment)
  }

  const metaDefinitions = document.querySelectorAll('.credits-meta dd')
  if (metaDefinitions.length >= 2) {
    metaDefinitions[0].textContent = String(config.songCredits.length)
    metaDefinitions[1].textContent = String(config.filmCredits.length)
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
    const scrollable = Math.max(1, document.documentElement.scrollHeight - window.innerHeight)
    const scrollProgress = Math.min(1, Math.max(0, window.scrollY / scrollable))
    document.documentElement.style.setProperty('--scroll-progress', scrollProgress.toFixed(3))
    const threshold = Math.min(210, innerHeight * .24)
    const index = Math.max(0, sections.findLastIndex(section => section.getBoundingClientRect().top <= threshold))
    document.body.classList.toggle('in-editorial', index > 0 || window.scrollY > 40)
    if (index === previous) return
    previous = index
    links.forEach((link, current) => {
      if (current === index) link.setAttribute('aria-current', 'location')
      else link.removeAttribute('aria-current')
    })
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
