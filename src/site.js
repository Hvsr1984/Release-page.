import { formatClock, releaseConfig } from './release.js'

function renderKeyValueRows(container, entries, options = {}) {
  if (!container) return
  const { stagger = false, grouped = false } = options
  const fragment = document.createDocumentFragment()
  const ordered = grouped && entries.length === 12
    ? [
        { role: entries[0][0], name: entries[0][1], lead: true, group: 'Featured' },
        { role: entries[1][0], name: entries[1][1], lead: true },
        { role: entries[2][0], name: entries[2][1], lead: true },
        { role: entries[3][0], name: entries[3][1], group: 'Performance' },
        { role: entries[4][0], name: entries[4][1] },
        { role: entries[6][0], name: entries[6][1] },
        { role: entries[7][0], name: entries[7][1] },
        { role: entries[8][0], name: entries[8][1] },
        { role: entries[5][0], name: entries[5][1], group: 'Music Production' },
        { role: entries[9][0], name: entries[9][1] },
        { role: entries[10][0], name: entries[10][1] },
        { role: entries[11][0], name: entries[11][1] },
      ]
    : entries.map(([role, name]) => ({ role, name }))

  ordered.forEach(({ role, name, lead, group }, index) => {
    const row = document.createElement('div')
    if (lead) row.classList.add('credit-row-lead')
    if (group) row.dataset.group = group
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

const THUMB_FALLBACK_SVG =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 120"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#141819"/><stop offset="55%" stop-color="#3a0e13"/><stop offset="100%" stop-color="#080909"/></linearGradient></defs><rect width="640" height="120" fill="url(#g)"/></svg>',
  )

let chapterWarmPromise = null

function loadAndDecodeImage(src, maxRetries = 2) {
  return new Promise(resolve => {
    let attempt = 0
    const tryLoad = () => {
      const img = new Image()
      img.decoding = 'async'
      const candidateSrc = attempt === 0 ? src : `${src}${src.includes('?') ? '&' : '?'}r=${attempt}`
      const finish = ok => {
        if (ok) {
          resolve({ ok: true, src: candidateSrc })
        } else if (attempt < maxRetries) {
          attempt += 1
          setTimeout(tryLoad, 220 * attempt * attempt)
        } else {
          resolve({ ok: false, src })
        }
      }
      img.onload = () => {
        if (typeof img.decode === 'function') {
          img.decode().then(() => finish(true), () => finish(true))
        } else {
          finish(true)
        }
      }
      img.onerror = () => finish(false)
      img.src = candidateSrc
    }
    tryLoad()
  })
}

export function warmChapterThumbnails(chapters = releaseConfig.chapters) {
  if (chapterWarmPromise) return chapterWarmPromise
  chapterWarmPromise = Promise.all(
    chapters.map(async (chapter, index) => {
      const img = document.querySelector(`.chapter[data-cue="${index}"] img.chapter-thumb`)
      const targetSrc = chapter.thumb || img?.getAttribute('src')
      if (!targetSrc) return true
      if (img && img.complete && img.naturalWidth > 0) {
        if (typeof img.decode === 'function') await img.decode().catch(() => {})
        img.dataset.loaded = 'true'
        return true
      }
      const res = await loadAndDecodeImage(targetSrc, 2)
      if (img) {
        img.src = res.ok ? res.src : THUMB_FALLBACK_SVG
        img.dataset.loaded = res.ok ? 'true' : 'fallback'
      }
      return res.ok
    }),
  )
  return chapterWarmPromise
}

export function initCinemaLoader(loaderEl = document.getElementById('cinema-loader')) {
  if (!loaderEl) return Promise.resolve()
  const setProgress = value => {
    loaderEl.style.setProperty('--load-progress', String(Math.min(1, Math.max(0.18, value))))
  }
  setProgress(0.28)
  const heroImgs = [...document.querySelectorAll('.entrance-image, .entrance-poster')]
  let completed = 0
  const total = Math.max(1, heroImgs.length)
  const waitHero = heroImgs.map(img => {
    const done = () => {
      completed += 1
      setProgress(0.32 + (completed / total) * 0.56)
    }
    if (img.complete && img.naturalWidth > 0) {
      if (typeof img.decode === 'function') return img.decode().catch(() => {}).then(done)
      done()
      return Promise.resolve()
    }
    return new Promise(resolve => {
      const finish = () => { done(); resolve() }
      img.addEventListener('load', () => {
        if (typeof img.decode === 'function') img.decode().catch(() => {}).then(finish)
        else finish()
      }, { once: true })
      img.addEventListener('error', finish, { once: true })
    })
  })
  const settleTimer = setTimeout(() => {
    setProgress(1)
    loaderEl.dataset.ready = 'true'
  }, 1800)
  return Promise.all(waitHero).then(() => {
    clearTimeout(settleTimer)
    setProgress(1)
    loaderEl.dataset.ready = 'true'
  })
}

function hydrateChapterStrip(chapters) {
  const strip = document.querySelector('.chapter-strip')
  if (!strip) return
  strip.style.gridTemplateColumns = `repeat(${Math.max(1, chapters.length)}, minmax(0, 1fr))`
  const existing = [...strip.querySelectorAll('[data-cue]')]
  if (existing.length === chapters.length) {
    existing.forEach((button, index) => {
      const chapter = chapters[index]
      const frame = button.querySelector('.chapter-frame')
      const thumb = button.querySelector('img.chapter-thumb')
      const time = button.querySelector('.cue-time')
      const title = button.querySelector('.chapter-name') || button.querySelector('span:last-child')
      button.title = `Jump to ${chapter.label} (Key ${index + 1})`
      if (frame) frame.dataset.frame = chapter.slug
      if (thumb && chapter.thumb && thumb.getAttribute('src') !== chapter.thumb) {
        thumb.src = chapter.thumb
      }
      if (thumb && !thumb.dataset.boundFallback) {
        thumb.dataset.boundFallback = '1'
        thumb.addEventListener('error', () => {
          if (thumb.src !== THUMB_FALLBACK_SVG) thumb.src = THUMB_FALLBACK_SVG
        }, { once: true })
      }
      if (time) time.innerHTML = `<span aria-hidden="true">${chapter.numeral}</span> &middot; ${formatClock(chapter.at)}`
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

    const frame = document.createElement('span')
    frame.className = 'chapter-frame'
    frame.dataset.frame = chapter.slug
    frame.setAttribute('aria-hidden', 'true')
    const art = document.createElement('img')
    art.className = 'chapter-thumb'
    art.width = 640
    art.height = 120
    art.alt = ''
    art.decoding = 'async'
    if (chapter.thumb) art.src = chapter.thumb
    frame.append(art)

    const caption = document.createElement('span')
    caption.className = 'chapter-caption'
    const time = document.createElement('span')
    time.className = 'cue-time'
    const num = document.createElement('span')
    num.setAttribute('aria-hidden', 'true')
    num.textContent = chapter.numeral
    time.append(num, ' · ' + formatClock(chapter.at))
    const label = document.createElement('span')
    label.className = 'chapter-name'
    label.textContent = chapter.label
    caption.append(time, label)

    button.append(frame, caption)
    fragment.append(button)
  })
  strip.replaceChildren(fragment)
}

export function initSite(config = releaseConfig) {
  hydrateChapterStrip(config.chapters)
  renderKeyValueRows(document.querySelector('.release-facts'), config.facts)
  const renderCreditsDeferred = () => {
    renderKeyValueRows(document.getElementById('song-credits'), config.songCredits, { stagger: true, grouped: true })
    renderKeyValueRows(document.getElementById('film-credits'), config.filmCredits, { stagger: true })
  }
  if ('requestIdleCallback' in window) {
    requestIdleCallback(renderCreditsDeferred, { timeout: 300 })
  } else {
    setTimeout(renderCreditsDeferred, 0)
  }

  if (config.ticket) {
    const ticketEl = document.getElementById('enter-experience')
    if (ticketEl) {
      const setText = (sel, val) => { const el = ticketEl.querySelector(sel); if (el && val) el.textContent = val }
      setText('.ticket-kicker', config.ticket.kicker)
      setText('.ticket-meta', config.ticket.meta)
      setText('.ticket-admit', config.ticket.headline)
      setText('#enter-label', config.ticket.cta)
      setText('.stub-serial', config.ticket.serial)
    }
  }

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
  const openCreditsViewer = document.getElementById('open-credits-artwork')
  const closeViewer = document.getElementById('close-artwork')
  const viewerKicker = viewer?.querySelector('.artwork-dialog-bar .label')
  const viewerTitle = document.getElementById('artwork-viewer-title')
  const viewerStage = viewer?.querySelector('.artwork-dialog-stage')
  const viewerNote = viewer?.querySelector('.artwork-dialog-note')
  let lastViewerOpener = openViewer

  const defaultModal = viewer && viewerTitle ? {
    kicker: viewerKicker?.textContent || 'OM / ARTWORK',
    title: viewerTitle.textContent,
    note: viewerNote?.textContent || '',
    pictureMarkup: viewerStage?.innerHTML || '',
  } : null

  function openArtworkModal(opener, customStudy = null) {
    if (!viewer || !closeViewer) return
    lastViewerOpener = opener || openViewer
    if (customStudy && viewerStage && viewerTitle && viewerNote) {
      if (viewerKicker) viewerKicker.textContent = customStudy.viewerKicker || customStudy.kicker
      viewerTitle.textContent = customStudy.viewerTitle || 'Artwork Study'
      viewerNote.textContent = customStudy.viewerNote || customStudy.caption
      const pic = document.createElement('picture')
      const src = document.createElement('source')
      src.type = 'image/webp'
      src.srcset = customStudy.srcset
      src.sizes = 'min(90vw, 720px)'
      const img = document.createElement('img')
      img.src = customStudy.src
      img.width = customStudy.width
      img.height = customStudy.height
      img.alt = customStudy.alt
      pic.append(src, img)
      viewerStage.replaceChildren(pic)
    } else if (defaultModal && viewerStage && viewerTitle && viewerNote) {
      if (viewerKicker) viewerKicker.textContent = defaultModal.kicker
      viewerTitle.textContent = defaultModal.title
      viewerNote.textContent = defaultModal.note
      viewerStage.innerHTML = defaultModal.pictureMarkup
    }
    if (typeof viewer.showModal === 'function') {
      if (!viewer.open) viewer.showModal()
    } else {
      viewer.setAttribute('open', '')
    }
    closeViewer.focus({ preventScroll: true })
  }

  if (viewer && openViewer && closeViewer) {
    openViewer.addEventListener('click', () => openArtworkModal(openViewer, null))
    closeViewer.addEventListener('click', () => {
      if (typeof viewer.close === 'function') viewer.close()
      else viewer.removeAttribute('open')
    })
    viewer.addEventListener('click', event => {
      if (event.target === viewer && typeof viewer.close === 'function') viewer.close()
    })
    viewer.addEventListener('close', () => {
      ;(lastViewerOpener || openViewer).focus({ preventScroll: true })
    })
  }

  initCreditsArtwork(config.creditsArtwork, openArtworkModal, openCreditsViewer)

  if (!('IntersectionObserver' in window)) return
  const links = [...document.querySelectorAll('.site-header nav a')]
  const sections = links.map(link => document.querySelector(link.hash))
  const headerEl = document.querySelector('.site-header')
  let lastHeaderHeight = 56
  let frame = 0
  let previous = -1
  let cachedScrollable = 1
  let cachedTops = []

  function syncHeaderHeight() {
    if (!headerEl) return lastHeaderHeight
    const rect = headerEl.getBoundingClientRect()
    const next = Math.round(rect.height)
    if (next > 0 && next !== lastHeaderHeight) {
      lastHeaderHeight = next
      document.documentElement.style.setProperty('--header-height', next + 'px')
      cachedTops = []
    }
    return lastHeaderHeight
  }

  function measureSections() {
    cachedScrollable = Math.max(1, document.documentElement.scrollHeight - window.innerHeight)
    const scrollOffset = window.scrollY
    cachedTops = sections.map(section => (section ? section.getBoundingClientRect().top + scrollOffset : 0))
  }

  function updateNav() {
    frame = 0
    if (window.scrollY <= 1) {
      if (previous > 0) {
        document.documentElement.style.setProperty('--scroll-progress', '0')
        document.body.classList.remove('in-editorial')
      }
      if (previous !== 0) {
        previous = 0
        links.forEach((link, current) => {
          if (current === 0) link.setAttribute('aria-current', 'location')
          else link.removeAttribute('aria-current')
        })
      }
      return
    }
    if (!cachedTops.length) measureSections()
    const scrollProgress = Math.min(1, Math.max(0, window.scrollY / cachedScrollable))
    document.documentElement.style.setProperty('--scroll-progress', scrollProgress.toFixed(3))
    const threshold = Math.min(180, Math.max(lastHeaderHeight + 28, window.innerHeight * .22))
    const viewThreshold = window.scrollY + threshold
    let index = 0
    for (let i = cachedTops.length - 1; i >= 0; i--) {
      if (cachedTops[i] <= viewThreshold) {
        index = i
        break
      }
    }
    document.body.classList.toggle('in-editorial', index > 0 || window.scrollY > 40)
    if (index === previous) return
    previous = index
    links.forEach((link, current) => {
      if (current === index) link.setAttribute('aria-current', 'location')
      else link.removeAttribute('aria-current')
    })
  }
  function queueNavUpdate(remeasure = false) {
    if (remeasure) cachedTops = []
    if (!frame) frame = requestAnimationFrame(updateNav)
  }
  window.addEventListener('scroll', () => queueNavUpdate(false), { passive: true })
  window.addEventListener('resize', () => { cachedTops = []; syncHeaderHeight(); if (window.scrollY > 1) queueNavUpdate(true) }, { passive: true })
  document.querySelector('.credits details')?.addEventListener('toggle', () => { cachedTops = [] })
  updateNav()

  const reveal = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue
      entry.target.classList.add('entered-section')
      reveal.unobserve(entry.target)
    }
  }, { threshold: .02 })
  document.querySelectorAll('.content-section').forEach(section => reveal.observe(section))

  // Pre-warm editorial artwork on hover/focus and align anchor scrolling precisely below sticky header
  const motionQuery = matchMedia('(prefers-reduced-motion: reduce)')
  links.forEach(link => {
    const warmEditorialImg = () => {
      const targetImg = link.hash === '#credits'
        ? document.getElementById('credits-plate-img')
        : link.hash === '#release'
          ? document.querySelector('.release-poster-frame img')
          : null
      if (targetImg && targetImg.loading === 'lazy') targetImg.loading = 'eager'
    }
    link.addEventListener('pointerenter', warmEditorialImg, { once: true })
    link.addEventListener('focus', warmEditorialImg, { once: true })
  })

  document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    const hash = anchor.getAttribute('href')
    if (!hash || hash === '#') return
    const target = hash === '#top' ? document.getElementById('journey') || document.body : document.querySelector(hash)
    if (!target) return
    anchor.addEventListener('click', event => {
      event.preventDefault()
      const headerHeight = syncHeaderHeight()
      const targetY = hash === '#top' || hash === '#journey'
        ? 0
        : Math.max(0, Math.round(target.getBoundingClientRect().top + window.scrollY - headerHeight))
      window.scrollTo({ top: targetY, behavior: motionQuery.matches ? 'auto' : 'smooth' })
      if (location.hash !== hash) history.replaceState(null, '', hash)
    })
  })
}

function initCreditsArtwork(artConfig, openModal, viewerButton) {
  const plate = document.getElementById('credits-plate')
  const picture = document.getElementById('credits-plate-picture')
  const img = document.getElementById('credits-plate-img')
  const kicker = document.getElementById('credits-caption-kicker')
  const caption = document.getElementById('credits-caption-text')
  if (!artConfig?.study || !plate || !picture || !img || !caption) return

  const study = artConfig.study
  if (viewerButton) {
    viewerButton.hidden = false
    viewerButton.addEventListener('click', () => openModal(viewerButton, study))
  }

  // Fallback gracefully to Blood Wood plate only if portrait image fails to load
  img.addEventListener('error', () => {
    const fb = artConfig.fallback
    if (!fb) return
    img.src = fb.src
    img.width = fb.width
    img.height = fb.height
    img.alt = fb.alt
    picture.replaceChildren(img)
    delete plate.dataset.variant
    if (kicker) kicker.hidden = true
    caption.textContent = fb.caption
    if (viewerButton) viewerButton.hidden = true
  }, { once: true })
}
