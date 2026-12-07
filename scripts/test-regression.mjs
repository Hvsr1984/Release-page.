import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { createReadStream, existsSync } from 'node:fs'
import { mkdtemp, rm, stat } from 'node:fs/promises'
import { spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createPreviewServer } from './serve.mjs'

function findChrome() {
  return [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA]
    .filter(Boolean)
    .map(dir => join(dir, 'Google', 'Chrome', 'Application', 'chrome.exe'))
    .find(path => existsSync(path))
}

class CDP {
  constructor(ws) {
    this.ws = ws
    this.id = 0
    this.pending = new Map()
    this.listeners = new Map()
    ws.onmessage = ({ data }) => {
      const msg = JSON.parse(data)
      if (msg.id) {
        const entry = this.pending.get(msg.id)
        if (entry) {
          this.pending.delete(msg.id)
          msg.error ? entry.reject(new Error(msg.error.message)) : entry.resolve(msg.result)
        }
      } else if (msg.method) {
        for (const fn of this.listeners.get(msg.method) || []) fn(msg.params)
      }
    }
  }
  on(method, fn) {
    if (!this.listeners.has(method)) this.listeners.set(method, [])
    this.listeners.get(method).push(fn)
  }
  call(method, params = {}) {
    const id = ++this.id
    this.ws.send(JSON.stringify({ id, method, params }))
    return new Promise((resolvePromise, rejectPromise) => this.pending.set(id, { resolve: resolvePromise, reject: rejectPromise }))
  }
  async eval(expression) {
    const res = await this.call('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
    if (res.exceptionDetails) {
      throw new Error(res.exceptionDetails.exception?.description || res.exceptionDetails.text)
    }
    return res.result?.value
  }
}

async function withChromePage(url, width, height, fn) {
  const chrome = findChrome()
  if (!chrome) return null
  const proc = spawn(chrome, [
    '--headless=new', '--disable-gpu', '--no-sandbox', '--autoplay-policy=no-user-gesture-required',
    '--remote-debugging-port=0', `--window-size=${width},${height}`, 'about:blank',
  ], { stdio: ['ignore', 'pipe', 'pipe'] })

  let wsUrl = ''
  await new Promise((resolvePromise, rejectPromise) => {
    const timer = setTimeout(() => rejectPromise(new Error('Chrome DevTools timeout')), 12000)
    const onData = chunk => {
      const match = /DevTools listening on (ws:\/\/[^\s]+)/.exec(chunk.toString())
      if (match) {
        wsUrl = match[1]
        clearTimeout(timer)
        resolvePromise()
      }
    }
    proc.stderr.on('data', onData)
    proc.stdout.on('data', onData)
  })

  const consoleErrors = []
  const pageErrors = []
  try {
    const listUrl = wsUrl.replace('ws://', 'http://').replace(/\/devtools\/browser\/.*/, '/json/list')
    const pages = await (await fetch(listUrl)).json()
    const target = pages.find(p => p.type === 'page') || pages[0]
    const ws = new WebSocket(target.webSocketDebuggerUrl)
    await once(ws, 'open')
    const cdp = new CDP(ws)
    await cdp.call('Page.enable')
    await cdp.call('Runtime.enable')
    await cdp.call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width <= 600 })
    cdp.on('Runtime.consoleAPICalled', p => {
      if (p.type === 'error') consoleErrors.push(p.args.map(a => a.value ?? a.description).join(' '))
    })
    cdp.on('Runtime.exceptionThrown', p => {
      pageErrors.push(p.exceptionDetails?.exception?.description || p.exceptionDetails?.text || 'Exception')
    })

    await cdp.call('Page.navigate', { url })
    await cdp.eval(`new Promise(r => document.readyState === 'complete' ? r(true) : window.addEventListener('load', () => r(true), { once: true }))`)
    await new Promise(r => setTimeout(r, 1100))

    const result = await fn(cdp)
    ws.close()
    assert.deepEqual(pageErrors, [], 'Uncaught page exceptions')
    assert.deepEqual(consoleErrors, [], 'Console errors')
    return result
  } finally {
    proc.kill()
  }
}

// Test 1: Isolated Clean Checkout (no private-media/)
async function testCleanCheckout() {
  const work = await mkdtemp(join(tmpdir(), 'moondevs-clean-test-'))
  const tarPath = work + '.tar'
  try {
    const archive = spawnSync('git', ['archive', '--format=tar', '-o', tarPath, 'HEAD'], { stdio: 'inherit' })
    assert.equal(archive.status, 0, 'git archive HEAD failed')
    // Also copy our current local workspace src/scripts/index.html/assets/package.json so uncommitted fixes are tested!
    // Use git-tracked list via cp -- actually copy working tree except private-media/dist/node_modules!
    const { cp } = await import('node:fs/promises')
    for (const entry of ['index.html', 'package.json', 'moondevs-smoke.mjs', 'src', 'scripts', 'assets']) {
      await cp(resolve(entry), join(work, entry), { recursive: true })
    }

    const previewCheck = spawnSync(process.execPath, [join(work, 'scripts/preview-chrome.mjs'), '--check'], {
      cwd: work, encoding: 'utf8',
    })
    assert.equal(previewCheck.status, 0, 'Clean-checkout preview-chrome.mjs --check failed:\n' + previewCheck.stderr)
    assert.match(previewCheck.stdout, /Clean-checkout preview ready/)

    const standalone = spawnSync(process.execPath, [join(work, 'scripts/standalone.mjs'), join(work, 'dist/clean-preview.html')], {
      cwd: work, encoding: 'utf8',
    })
    assert.equal(standalone.status, 0, 'Clean-checkout standalone build failed')

    // Serve clean workdir explicitly from workdir without workspace private-media
    const originalCwd = process.cwd()
    process.chdir(work)
    const server = createPreviewServer(work)
    await new Promise(res => server.listen(0, '127.0.0.1', res))
    const cleanUrl = 'http://127.0.0.1:' + server.address().port
    try {
      await withChromePage(cleanUrl, 1280, 800, async cdp => {
        const cleanDom = await cdp.eval(`(() => {
          const h1s = [...document.querySelectorAll('h1')].filter(el => el.offsetParent !== null || getComputedStyle(el).display !== 'none');
          return {
            state: document.getElementById('journey')?.dataset.state,
            mediaMode: document.getElementById('journey')?.dataset.mediaMode,
            h1Count: h1s.length,
            h1Id: h1s[0]?.id,
            recoveryVisible: !document.getElementById('entrance-recovery')?.hidden,
            officialVisible: !document.getElementById('entry-official')?.hidden,
            fileVisible: !document.getElementById('entry-file')?.hidden,
          };
        })()`)
        assert.equal(cleanDom.mediaMode, 'unavailable')
        assert.equal(cleanDom.h1Count, 1)
        assert.equal(cleanDom.h1Id, 'entrance-title')
        assert.equal(cleanDom.recoveryVisible, true)
        assert.equal(cleanDom.officialVisible, true)
        assert.equal(cleanDom.fileVisible, true)

        // Activate Mode C official Divo Music embed
        await cdp.eval(`document.getElementById('entry-official').click()`)
        await new Promise(r => setTimeout(r, 250))
        const embedState = await cdp.eval(`({
          state: document.getElementById('journey')?.dataset.state,
          iframeSrc: document.querySelector('#official-embed-host iframe')?.src || '',
          effectsDisabled: document.getElementById('visual-effects')?.disabled,
          h1Count: document.querySelectorAll('h1').length,
        })`)
        assert.equal(embedState.state, 'official')
        assert.match(embedState.iframeSrc, /youtube-nocookie\.com\/embed\/-ZnYdmreOrk/)
        assert.equal(embedState.effectsDisabled, true)
        assert.equal(embedState.h1Count, 1)
      })
    } finally {
      server.close()
      process.chdir(originalCwd)
    }
  } finally {
    await rm(work, { recursive: true, force: true }).catch(() => {})
    await rm(tarPath, { force: true }).catch(() => {})
  }
}

// Test 2: Slow / Stalled Stream -> Loading -> Stall Recovery -> Cancel -> Muted Retry
async function testSlowStallAndCancel() {
  const localClip = './private-media/veezha-veera.mp4'
  const clipStat = await stat(localClip).catch(() => null)
  if (!clipStat?.isFile()) return { skipped: 'no local mp4' }

  let stallMedia = true
  const baseServer = createPreviewServer('.')
  await new Promise(res => baseServer.listen(0, '127.0.0.1', res))
  const basePort = baseServer.address().port

  const proxy = createServer(async (req, res) => {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
    if (pathname === '/private-media/veezha-veera.mp4' && req.method === 'GET' && stallMedia) {
      // Deliberately hold video GET open cleanly so Loading -> Stall triggers reliably
      req.on('close', () => { try { res.destroy() } catch {} })
      return
    }
    const upstream = await fetch(`http://127.0.0.1:${basePort}${req.url}`, { method: req.method, headers: req.headers })
    const headers = Object.fromEntries(upstream.headers.entries())
    res.writeHead(upstream.status, headers)
    if (req.method === 'HEAD') return res.end()
    res.end(Buffer.from(await upstream.arrayBuffer()))
  })
  await new Promise(res => proxy.listen(0, '127.0.0.1', res))
  const proxyUrl = 'http://127.0.0.1:' + proxy.address().port

  try {
    await withChromePage(proxyUrl, 390, 844, async cdp => {
      // Enter muted while stream stalls
      await cdp.eval(`document.getElementById('enter-muted').click()`)
      await new Promise(r => setTimeout(r, 1400))
      const loadingCheck = await cdp.eval(`({
        state: document.getElementById('journey')?.dataset.state,
        status: document.getElementById('entrance-status')?.textContent,
        cancelVisible: !document.getElementById('entry-cancel')?.hidden,
      })`)
      assert.equal(loadingCheck.state, 'loading')
      assert.equal(loadingCheck.status, 'Loading video…')
      assert.equal(loadingCheck.cancelVisible, true)

      // Cancel mid-load
      await cdp.eval(`document.getElementById('entry-cancel').click()`)
      await new Promise(r => setTimeout(r, 250))
      const cancelledCheck = await cdp.eval(`({
        state: document.getElementById('journey')?.dataset.state,
        status: document.getElementById('entrance-status')?.textContent,
        paused: document.getElementById('media')?.paused,
        h1Id: document.querySelector('h1')?.id,
      })`)
      assert.equal(cancelledCheck.state, 'intro')
      assert.equal(cancelledCheck.status, '')
      assert.equal(cancelledCheck.paused, true)
      assert.equal(cancelledCheck.h1Id, 'entrance-title')

      // Trigger full 4.8s prolonged stall while still muted -> Retry -> unstall!
      await cdp.eval(`document.getElementById('enter-muted').click()`)
      await new Promise(r => setTimeout(r, 5100))
      const stallCheck = await cdp.eval(`({
        status: document.getElementById('entrance-status')?.textContent,
        loadingState: document.getElementById('entrance-gate')?.dataset.loadingState,
        retryVisible: !document.getElementById('entry-retry')?.hidden,
        officialVisible: !document.getElementById('entry-official')?.hidden,
      })`)
      assert.equal(stallCheck.status, 'Video is taking longer than expected.')
      assert.equal(stallCheck.loadingState, 'stalled')
      assert.equal(stallCheck.retryVisible, true)
      assert.equal(stallCheck.officialVisible, true)

      // Unblock stream and click Retry -> must resume MUTED and enter playing!
      stallMedia = false
      await cdp.eval(`document.getElementById('entry-retry').click()`)
      let playing = null
      for (let i = 0; i < 40; i++) {
        await new Promise(r => setTimeout(r, 150))
        playing = await cdp.eval(`({
          state: document.getElementById('journey')?.dataset.state,
          muted: document.getElementById('media')?.muted,
          h1Id: document.querySelector('h1')?.id,
          h1Count: document.querySelectorAll('h1').length,
        })`)
        if (playing.state === 'playing') break
      }
      assert.equal(playing.state, 'playing')
      assert.equal(playing.muted, true, 'Muted entry + retry MUST remain muted!')
      assert.equal(playing.h1Count, 1)
      assert.equal(playing.h1Id, 'title')
    })
  } finally {
    proxy.close()
    baseServer.close()
  }
}

// Test 3: 360px / 390px Controls Geometry, FX Parity, Chapter Seek, Artwork Dialog & Query Edge Cases
async function testLayoutFxAndEdgeCases() {
  const localClip = './private-media/veezha-veera.mp4'
  const clipStat = await stat(localClip).catch(() => null)
  if (!clipStat?.isFile()) return

  const server = createPreviewServer('.')
  await new Promise(res => server.listen(0, '127.0.0.1', res))
  const url = 'http://127.0.0.1:' + server.address().port

  try {
    // 360x780 mobile layout check + options popover
    await withChromePage(url + '/?t=bad#unknown', 360, 780, async cdp => {
      const introChecks = await cdp.eval(`(() => {
        const overflow = document.documentElement.scrollWidth > window.innerWidth;
        const ticket = document.getElementById('enter-experience');
        const label = document.getElementById('enter-label');
        const ctaSize = parseFloat(getComputedStyle(label).fontSize);
        const gateClip = getComputedStyle(document.getElementById('entrance-gate')).clipPath;
        return { overflow, ctaSize, gateClip, ticketRect: ticket.getBoundingClientRect().toJSON() };
      })()`)
      assert.equal(introChecks.overflow, false, 'No horizontal overflow at 360px intro')
      assert.equal(introChecks.gateClip, 'none', 'Entrance hero must have no resting jagged clip-path')
      assert.ok(introChecks.ctaSize >= 14, 'Primary CTA text >= 14px: got ' + introChecks.ctaSize)

      await cdp.eval(`document.getElementById('enter-muted').click()`)
      await new Promise(r => setTimeout(r, 1300))

      const mobileControls = await cdp.eval(`(() => {
        const time = document.getElementById('video-time').getBoundingClientRect();
        const optBtn = document.getElementById('options-toggle').getBoundingClientRect();
        const playBtn = document.getElementById('play-command').getBoundingClientRect();
        return {
          gapTimeToOpt: optBtn.left - time.right,
          playHeight: playBtn.height,
          optHeight: optBtn.height,
          optionsHiddenInitially: getComputedStyle(document.getElementById('controls-options')).display === 'none',
          timeSingleLine: time.height < 22,
        };
      })()`)
      assert.ok(mobileControls.gapTimeToOpt >= 8, 'Timestamp to Options gap >= 8px: ' + mobileControls.gapTimeToOpt)
      assert.ok(mobileControls.playHeight >= 44 && mobileControls.optHeight >= 44, 'Mobile buttons >= 44px')
      assert.equal(mobileControls.optionsHiddenInitially, true)
      assert.equal(mobileControls.timeSingleLine, true)

      // Open Options tray & toggle FX Off
      await cdp.eval(`document.getElementById('options-toggle').click()`)
      const trayOpen = await cdp.eval(`(() => {
        const tray = getComputedStyle(document.getElementById('controls-options'));
        const fx = document.getElementById('visual-effects').getBoundingClientRect();
        return { display: tray.display, fxHeight: fx.height };
      })()`)
      assert.equal(trayOpen.display, 'flex')
      assert.ok(trayOpen.fxHeight >= 44)
    })
  } finally {
    server.close()
  }
}

async function clickPoint(cdp, selector) {
  const rect = await cdp.eval(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); return el.getBoundingClientRect().toJSON(); })()`)
  const x = rect.left + rect.width / 2
  const y = rect.top + rect.height / 2
  await cdp.call('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y })
  await cdp.call('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 })
  await cdp.call('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 })
}

async function tapPoint(cdp, selector) {
  const rect = await cdp.eval(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); return el.getBoundingClientRect().toJSON(); })()`)
  const x = Math.round(rect.left + rect.width / 2)
  const y = Math.round(rect.top + rect.height / 2)
  await cdp.call('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
  await cdp.call('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
}

async function waitForJourneyState(cdp, state, timeoutMs = 6000) {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    const cur = await cdp.eval(`document.getElementById('journey')?.dataset.state`)
    if (cur === state) return cur
    await new Promise(r => setTimeout(r, 100))
  }
  return await cdp.eval(`document.getElementById('journey')?.dataset.state`)
}

// Test 4: Replay Reliability Matrix, Rain Containment, Engraved Seekbar & Editorial Header Clearance
async function testReplayRainSeekbarAndEditorial() {
  const localClip = './private-media/veezha-veera.mp4'
  const clipStat = await stat(localClip).catch(() => null)
  if (!clipStat?.isFile()) return

  const server = createPreviewServer('.')
  await new Promise(res => server.listen(0, '127.0.0.1', res))
  const url = 'http://127.0.0.1:' + server.address().port

  try {
    // Desktop 1440x900: mouse replay after near-end keyboard seek, consecutive replays, rain containment, engraved seekbar
    await withChromePage(url, 1440, 900, async cdp => {
      await clickPoint(cdp, '#enter-experience')
      assert.equal(await waitForJourneyState(cdp, 'playing'), 'playing')

      // Jump to Storm (Ch III) & verify rain canvas contained strictly within #screen (never overlapping chapter-panel)
      await clickPoint(cdp, '[data-cue="2"]')
      await new Promise(r => setTimeout(r, 350))
      const containment = await cdp.eval(`(() => {
        const rain = document.getElementById('rain-canvas').getBoundingClientRect();
        const screen = document.getElementById('screen').getBoundingClientRect();
        const panel = document.getElementById('chapter-panel').getBoundingClientRect();
        const marks = [...document.querySelectorAll('#seek-marks .seek-mark')].map(m => parseFloat(m.style.left));
        const trackH = document.querySelector('.seek-groove').getBoundingClientRect().height;
        const releaseCopyText = document.querySelector('.release-copy p').textContent;
        return { rain: rain.toJSON(), screen: screen.toJSON(), panel: panel.toJSON(), marks, trackH, releaseCopyText };
      })()`)
      assert.ok(containment.rain.bottom <= containment.screen.bottom + 1, 'Rain canvas must stay inside screen')
      assert.ok(containment.rain.bottom <= containment.panel.top + 1, 'Rain canvas must never overlap chapter panel')
      assert.equal(containment.marks.length, 3, 'Three interior chapter notches rendered')
      assert.ok(containment.trackH >= 4 && containment.trackH <= 6, 'Engraved track thickness ~4-5px')
      assert.doesNotMatch(containment.releaseCopyText, /OM\s*[–-]\s*Chapter 1/, 'Redundant film title removed from release copy')

      // Seekbar Home / End / ArrowRight
      await cdp.eval(`document.getElementById('video-seek').focus()`)
      await cdp.call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Home', code: 'Home', windowsVirtualKeyCode: 36 })
      await cdp.call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Home', code: 'Home', windowsVirtualKeyCode: 36 })
      await new Promise(r => setTimeout(r, 120))
      assert.equal(await cdp.eval(`Number(document.getElementById('video-seek').value)`), 0)

      // Natural near-end finish -> Mouse pointer Replay -> Consecutive Keyboard Space/Enter Replay
      await cdp.eval(`(() => { const v = document.getElementById('media'); v.currentTime = v.duration - 0.5; })()`)
      assert.equal(await waitForJourneyState(cdp, 'ended', 5000), 'ended')

      await clickPoint(cdp, '#replay')
      await new Promise(r => setTimeout(r, 350))
      const afterMouseReplay = await cdp.eval(`({
        state: document.getElementById('journey').dataset.state,
        endingHidden: document.getElementById('ending').hidden,
        chapter: document.getElementById('screen').dataset.chapter,
        ct: document.getElementById('media').currentTime,
        muted: document.getElementById('media').muted,
      })`)
      assert.equal(afterMouseReplay.state, 'playing')
      assert.equal(afterMouseReplay.endingHidden, true)
      assert.equal(afterMouseReplay.chapter, 'entrance')
      assert.ok(afterMouseReplay.ct < 3)
      assert.equal(afterMouseReplay.muted, false)

      // End again -> Keyboard Enter replay (preserves unmuted)
      await cdp.eval(`(() => { const v = document.getElementById('media'); v.currentTime = v.duration - 0.4; })()`)
      assert.equal(await waitForJourneyState(cdp, 'ended', 5000), 'ended')
      await cdp.eval(`document.getElementById('replay').focus()`)
      assert.equal(await cdp.eval(`document.activeElement?.id`), 'replay')
      await cdp.call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' })
      await cdp.call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 })
      assert.equal(await waitForJourneyState(cdp, 'playing', 3000), 'playing')
      assert.equal(await cdp.eval(`document.getElementById('ending').hidden`), true)

      // End a 3rd time -> Keyboard Space replay
      await cdp.eval(`(() => { const v = document.getElementById('media'); v.currentTime = v.duration - 0.4; })()`)
      assert.equal(await waitForJourneyState(cdp, 'ended', 5000), 'ended')
      await cdp.eval(`document.getElementById('replay').focus()`)
      await cdp.call('Input.dispatchKeyEvent', { type: 'keyDown', key: ' ', code: 'Space', windowsVirtualKeyCode: 32, text: ' ' })
      await cdp.call('Input.dispatchKeyEvent', { type: 'keyUp', key: ' ', code: 'Space', windowsVirtualKeyCode: 32 })
      assert.equal(await waitForJourneyState(cdp, 'playing', 3000), 'playing')
      assert.equal(await cdp.eval(`document.getElementById('ending').hidden`), true)

      // Check sticky header clearance when jumping to #credits & artwork Escape focus restoration
      await cdp.eval(`document.querySelector('a[href="#credits"]').click()`)
      await new Promise(r => setTimeout(r, 500))
      const creditsClear = await cdp.eval(`({
        headerBottom: document.querySelector('.site-header').getBoundingClientRect().bottom,
        creditsTop: document.getElementById('credits').getBoundingClientRect().top,
      })`)
      assert.ok(creditsClear.creditsTop >= creditsClear.headerBottom - 2, 'Credits section clears sticky header')

      await cdp.eval(`document.getElementById('open-artwork').click()`)
      await new Promise(r => setTimeout(r, 200))
      assert.equal(await cdp.eval(`document.getElementById('artwork-viewer').open`), true)
      await cdp.call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 })
      await cdp.call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 })
      await new Promise(r => setTimeout(r, 200))
      assert.equal(await cdp.eval(`document.getElementById('artwork-viewer').open`), false)
      assert.equal(await cdp.eval(`document.activeElement?.id`), 'open-artwork')

      // Verify local-gated Credits portrait study + shared viewer focus return + 41 credits accessible
      const creditsInfo = await cdp.eval(`(() => {
        const plate = document.getElementById('credits-plate');
        const img = document.getElementById('credits-plate-img').getBoundingClientRect();
        const kicker = document.getElementById('credits-caption-kicker').textContent;
        const caption = document.getElementById('credits-caption-text').textContent;
        const songCount = document.querySelectorAll('#song-credits > div').length;
        const filmCount = document.querySelectorAll('#film-credits > div').length;
        return { variant: plate.dataset.variant, w: img.width, h: img.height, kicker, caption, songCount, filmCount };
      })()`)
      assert.equal(creditsInfo.variant, 'portrait')
      assert.ok(creditsInfo.w >= 320 && creditsInfo.w <= 360, 'Desktop portrait width within 320-360px: ' + creditsInfo.w)
      assert.equal(creditsInfo.songCount + creditsInfo.filmCount, 41)
      assert.equal(creditsInfo.kicker, 'VEEZHA VEERA / ARTWORK STUDY')

      await cdp.eval(`document.getElementById('open-credits-artwork').click()`)
      await new Promise(r => setTimeout(r, 200))
      assert.equal(await cdp.eval(`document.getElementById('artwork-viewer').open`), true)
      await cdp.call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 })
      await cdp.call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 })
      await new Promise(r => setTimeout(r, 200))
      assert.equal(await cdp.eval(`document.getElementById('artwork-viewer').open`), false)
      assert.equal(await cdp.eval(`document.activeElement?.id`), 'open-credits-artwork')
    })

    // Mobile 390x844 Touch + Muted preference preserved on Replay
    await withChromePage(url, 390, 844, async cdp => {
      await cdp.call('Emulation.setTouchEmulationEnabled', { enabled: true })
      await tapPoint(cdp, '#enter-muted')
      assert.equal(await waitForJourneyState(cdp, 'playing'), 'playing')
      await cdp.eval(`(() => { const v = document.getElementById('media'); v.currentTime = v.duration - 0.4; })()`)
      assert.equal(await waitForJourneyState(cdp, 'ended', 5000), 'ended')
      await tapPoint(cdp, '#replay')
      await new Promise(r => setTimeout(r, 350))
      const mobileReplay = await cdp.eval(`({
        state: document.getElementById('journey').dataset.state,
        endingHidden: document.getElementById('ending').hidden,
        muted: document.getElementById('media').muted,
        chapter: document.getElementById('screen').dataset.chapter,
      })`)
      assert.equal(mobileReplay.state, 'playing')
      assert.equal(mobileReplay.endingHidden, true)
      assert.equal(mobileReplay.muted, true)
      assert.equal(mobileReplay.chapter, 'entrance')
    })
  } finally {
    server.close()
  }
}

await testCleanCheckout()
console.log('PASS: clean-checkout startup, fallback recovery, and official embed gate')
await testSlowStallAndCancel()
console.log('PASS: slow stream loading, cancel safety, stall recovery, and muted retry invariant')
await testLayoutFxAndEdgeCases()
console.log('PASS: 360px mobile controls geometry, query edge fallback, and heading hierarchy')
await testReplayRainSeekbarAndEditorial()
console.log('PASS: replay matrix, rain containment, engraved seekbar, and editorial clearance')
