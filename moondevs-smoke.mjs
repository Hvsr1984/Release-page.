import assert from 'node:assert/strict'
import { open, readFile, stat } from 'node:fs/promises'
import { Script } from 'node:vm'
import { chapters, chapterAt, filmCredits, release, songCredits } from './src/release.js'
import { cinematicCues, cueSourceHash } from './src/cinematic-cues.js'

const html = await readFile('./index.html', 'utf8')
const app = await readFile('./src/app.js', 'utf8')
const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1])
assert.equal(new Set(ids).size, ids.length)
for (const [,id] of app.matchAll(/\$\('([^']+)'\)/g)) assert.ok(ids.includes(id), id)
assert.ok(html.includes('<video id="media"') && html.includes('id="video-file"') && html.includes('id="entrance-recovery"'))
assert.ok(!/youtube\.com|youtube-nocookie\.com/i.test(html))
assert.equal((html.match(/<h1\b/g) || []).length, 1)
assert.match(html, /<h1[^>]*id="entrance-title"/)
assert.equal((html.match(/data-cue=/g) || []).length, chapters.length)
chapters.forEach(({at},index) => {
  assert.equal(chapterAt(at),index)
  if (index) assert.equal(chapterAt(at-.000001),index-1)
})
assert.equal(chapterAt(release.duration),3)
assert.match(cueSourceHash, /^[0-9a-f]{64}$/)
assert.ok(cinematicCues.length >= 50)
cinematicCues.forEach(([seconds,strength], index) => {
  assert.ok(seconds < release.duration && strength > 0 && strength <= 1)
  if (index) assert.ok(seconds - cinematicCues[index - 1][0] > .3)
})
assert.equal((html.match(/<video\b/g) || []).length, 1)
assert.match(html, /<video[^>]*data-src="\.\/private-media\/veezha-veera\.mp4"[^>]*playsinline/)
assert.doesNotMatch(html, /<video[^>]*\b(autoplay|muted|controls|poster)\b/)
assert.doesNotMatch(html, /id="forest"|id="official"/)
assert.equal(songCredits.length,12)
assert.equal(filmCredits.length,29)

const offline=await readFile(process.argv[2] || 'dist/Blood-Wood-Preview.html','utf8')
const code=/<script>([\s\S]+?)<\/script>/.exec(offline)?.[1]
assert.ok(code)
new Script(code,{filename:'Blood-Wood-Preview.html'})
assert.ok(offline.includes('data:image/webp;base64,'))
assert.ok(offline.includes('data:image/svg+xml;base64,'))
assert.ok(!offline.includes('src="./src/'))
const { createPreviewServer }=await import('./scripts/serve.mjs')
const server=createPreviewServer()
const clipPath='./private-media/veezha-veera.mp4'
const localClip=(await stat(clipPath).catch(error => { if (error.code !== 'ENOENT') throw error }))?.size
try {
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve))
  const base='http://127.0.0.1:'+server.address().port
  const page=await fetch(base)
  assert.equal(page.status,200)
  assert.equal(await page.text(),html)
  for (const [file, mime] of [
    ['entrance-forest.webp', 'image/webp'],
    ['entrance-forest-800.webp', 'image/webp'],
    ['om-poster.webp', 'image/webp'],
    ['om-poster-640.webp', 'image/webp'],
    ['om-poster-mobile.webp', 'image/webp'],
    ['om-poster.jpg', 'image/jpeg'],
    ['chapter-01-the-entrance.webp', 'image/webp'],
    ['chapter-02-the-blood-wood.webp', 'image/webp'],
    ['chapter-03-the-storm.webp', 'image/webp'],
    ['chapter-04-the-awakening.webp', 'image/webp'],
    ['credits-veezha-veera-360.webp', 'image/webp'],
    ['credits-veezha-veera-640.webp', 'image/webp'],
    ['credits-veezha-veera-960.webp', 'image/webp'],
    ['credits-veezha-veera-1280.webp', 'image/webp'],
    ['film-grain.webp', 'image/webp'],
  ]) {
    const artwork=await fetch(base+'/assets/'+file)
    assert.equal(artwork.status,200)
    assert.equal(artwork.headers.get('content-type'),mime)
    assert.deepEqual(Buffer.from(await artwork.arrayBuffer()),await readFile('./assets/'+file))
  }
  assert.ok(html.includes('id="rain-canvas"') && html.includes('id="artwork-viewer"'))
  const mediaStatusRes = await fetch(base + '/api/media-status')
  assert.equal(mediaStatusRes.status, 200)
  const mediaStatus = await mediaStatusRes.json()
  assert.equal(Boolean(mediaStatus.localClipAvailable), Boolean(localClip))
  const partial=await fetch(base+'/private-media/veezha-veera.mp4',{headers:{Range:'bytes=0-43'}})
  assert.equal(partial.status,localClip ? 206 : 404)
  if (localClip) {
    const media=await open(clipPath)
    try {
      const header=Buffer.alloc(44)
      await media.read(header,0,header.length,0)
      assert.equal(header.toString('ascii',4,8),'ftyp')
      assert.equal(Buffer.from(await partial.arrayBuffer()).compare(header),0)
      assert.equal(partial.headers.get('content-range'),'bytes 0-43/'+localClip)
    } finally { await media.close() }
  }
  assert.equal((await fetch(base+'/missing.js')).status,404)
} finally {
  server.close()
}
console.log(JSON.stringify({chapters:chapters.length,credits:songCredits.length+filmCredits.length,localClipBytes:localClip,offlineBytes:Buffer.byteLength(offline)}))

