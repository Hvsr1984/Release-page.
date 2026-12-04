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
  const page = await fetch(url)
  const media = await fetch(url + '/private-media/veezha-veera.mp4', { headers: { Range: 'bytes=0-31' } })
  if (!page.ok || !(await page.text()).includes('<html') || media.status !== 206 || (await media.arrayBuffer()).byteLength !== 32) {
    throw new Error('Preview verification failed. Check index.html and private-media/veezha-veera.mp4.')
  }
  console.log('Page and original video are ready at ' + url)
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
