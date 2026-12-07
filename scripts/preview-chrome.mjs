import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { once } from 'node:events'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createPreviewServer } from './serve.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
process.chdir(root)
const checking = process.argv.includes('--check')
const server = createPreviewServer(root)

async function listen(port) {
  server.listen(port, '127.0.0.1')
  await once(server, 'listening')
}

try {
  try {
    await listen(checking ? 0 : 4173)
  } catch (error) {
    if (error.code !== 'EADDRINUSE') throw error
    await listen(0)
  }
  const url = 'http://127.0.0.1:' + server.address().port
  const [page, appScript, mediaModule, mediaStatus] = await Promise.all([
    fetch(url),
    fetch(url + '/src/app.js'),
    fetch(url + '/src/media.js'),
    fetch(url + '/api/media-status'),
  ])
  const pageHtml = await page.text()
  if (!page.ok || !pageHtml.includes('<html') || !appScript.ok || !mediaModule.ok || !mediaStatus.ok) {
    throw new Error('Preview verification failed. Core HTML or module assets failed to serve.')
  }
  const status = await mediaStatus.json()
  if (status.localClipAvailable) {
    const media = await fetch(url + '/private-media/veezha-veera.mp4', { headers: { Range: 'bytes=0-31' } })
    if (media.status !== 206 || (await media.arrayBuffer()).byteLength !== 32) {
      throw new Error('Preview verification failed. Local private-media/veezha-veera.mp4 exists but byte-range serving failed.')
    }
    console.log(`Page and local MP4 ready at ${url} (Mode A: direct playback, ${status.localClipBytes} bytes)`)
  } else {
    console.log(`Clean-checkout preview ready at ${url} (private-media/veezha-veera.mp4 absent; official embed & local file-picker fallback active)`)
  }
  if (checking) {
    server.close()
  } else {
    console.log('Keep this window open while viewing the preview. Press Ctrl+C to stop.')
    const chrome = [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA]
      .filter(Boolean)
      .map(dir => join(dir, 'Google', 'Chrome', 'Application', 'chrome.exe'))
      .find(path => existsSync(path))
    if (chrome) {
      const browser = spawn(chrome, ['--new-window', url], { stdio: 'ignore', detached: true })
      browser.on('error', () => console.log('Open the address above in Chrome.'))
      browser.unref()
    } else {
      console.log('Open the address above in Chrome.')
    }
  }
} catch (error) {
  console.error(error.message)
  server.close()
  process.exitCode = 1
}
