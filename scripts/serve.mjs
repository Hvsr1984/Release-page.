import { createServer } from 'node:http'
import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'
import { pathToFileURL } from 'node:url'

const types = { '.js': 'text/javascript; charset=utf-8', '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.mp4': 'video/mp4', '.json': 'application/json' }
export function createPreviewServer(directory = '.') {
  const root = resolve(directory)
  const mediaDir = resolve('private-media')
  return createServer(async (request, response) => {
  try {
    if (!['GET', 'HEAD'].includes(request.method)) return response.writeHead(405).end()
    const route = decodeURIComponent(new URL(request.url, 'http://localhost').pathname)
    if (route === '/api/media-status') {
      const clipPath = resolve(mediaDir, 'veezha-veera.mp4')
      const clipStat = await stat(clipPath).catch(error => (error.code === 'ENOENT' ? null : Promise.reject(error)))
      const payload = JSON.stringify({
        localClipAvailable: Boolean(clipStat?.isFile()),
        localClipBytes: clipStat?.isFile() ? clipStat.size : null,
        mode: clipStat?.isFile() ? 'local-direct' : 'official-fallback',
      })
      response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' })
      if (request.method === 'HEAD') return response.end()
      return response.end(payload)
    }
    const isPrivateMedia = route.startsWith('/private-media/')
    const path = isPrivateMedia
      ? resolve(mediaDir, '.' + route.slice('/private-media'.length))
      : resolve(root, '.' + (route === '/' ? '/index.html' : route))
    const contentType = types[extname(path)]
    const allowedRoot = isPrivateMedia ? mediaDir : root
    if (!contentType || !path.startsWith(allowedRoot + sep) || /(?:^|[\\/])\./.test(path.slice(allowedRoot.length))) {
      return response.writeHead(404).end()
    }
    const info = await stat(path)
    if (!info.isFile()) return response.writeHead(404).end()
    const headers = { 'Content-Type': contentType, 'Accept-Ranges': 'bytes', 'X-Content-Type-Options': 'nosniff' }
    let start = 0
    let end = info.size - 1
    if (request.headers.range) {
      const byteRange = /^bytes=(\d*)-(\d*)$/.exec(request.headers.range)
      if (!byteRange || (!byteRange[1] && !byteRange[2])) return response.writeHead(416).end()
      start = byteRange[1] ? Number(byteRange[1]) : Math.max(0, info.size - Number(byteRange[2]))
      if (byteRange[1] && byteRange[2]) end = Math.min(end, Number(byteRange[2]))
      if (start > end) return response.writeHead(416, { 'Content-Range': 'bytes */' + info.size }).end()
      headers['Content-Range'] = 'bytes ' + start + '-' + end + '/' + info.size
    }
    response.writeHead(request.headers.range ? 206 : 200, { ...headers, 'Content-Length': end - start + 1 })
    if (request.method === 'HEAD') return response.end()
    const stream = createReadStream(path, { start, end })
    response.on('close', () => stream.destroy())
    stream.on('error', () => response.destroy())
    stream.pipe(response)
  } catch {
    response.writeHead(404).end()
  }
  })
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const server = createPreviewServer(process.argv[2])
  server.listen(Number(process.env.BLOOD_WOOD_PORT || 4173), '127.0.0.1', () => {
    console.log('Into the Blood Wood: http://127.0.0.1:' + server.address().port)
  })
}
