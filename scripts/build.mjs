import { createHash } from 'node:crypto'
import { copyFile, mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { basename, extname, resolve } from 'node:path'
import { Script } from 'node:vm'

const root = new URL('../', import.meta.url)
const output = new URL('dist/', root)
const assetsOut = new URL('assets/', output)

const hash8 = data => createHash('sha256').update(data).digest('hex').slice(0, 8)

function minifyCss(css) {
  let out = ''
  let inComment = false
  let quote = ''
  for (let i = 0; i < css.length; i++) {
    const ch = css[i]
    const next = css[i + 1]
    if (inComment) {
      if (ch === '*' && next === '/') { inComment = false; i++ }
      continue
    }
    if (quote) {
      out += ch
      if (ch === '\\') { out += next || ''; i++ }
      else if (ch === quote) quote = ''
      continue
    }
    if (ch === '"' || ch === "'") { quote = ch; out += ch; continue }
    if (ch === '/' && next === '*') { inComment = true; i++; continue }
    if (/\s/.test(ch)) {
      const prev = out[out.length - 1] || ''
      let j = i + 1
      while (j < css.length && /\s/.test(css[j])) j++
      const upcoming = css[j] || ''
      i = j - 1
      if (!prev || '{}:;,>('.includes(prev) || '{}:;,>)'.includes(upcoming)) continue
      out += ' '
      continue
    }
    if (ch === ';' && css.slice(i + 1).trimStart().startsWith('}')) continue
    out += ch
  }
  return out.trim()
}

function stripSafeJsWhitespace(source) {
  return source
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(line => line && !line.startsWith('//'))
    .join('\n')
}

await rm(output, { recursive: true, force: true })
await mkdir(assetsOut, { recursive: true })
await copyFile(new URL('robots.txt', root), new URL('robots.txt', output))

// 1. Fingerprint all images/SVGs under assets/
const assetFiles = await readdir(new URL('assets/', root))
const assetMap = new Map()
for (const file of assetFiles) {
  const bytes = await readFile(new URL('assets/' + file, root))
  const ext = extname(file)
  const name = basename(file, ext)
  const fingerprinted = `${name}.${hash8(bytes)}${ext}`
  assetMap.set(file, fingerprinted)
  await writeFile(new URL(fingerprinted, assetsOut), bytes)
}

const rewriteAssetRefs = text => {
  let out = text
  for (const [original, hashed] of assetMap) {
    out = out
      .replaceAll('./assets/' + original, './assets/' + hashed)
      .replaceAll('../assets/' + original, '/assets/' + hashed)
  }
  return out
}

// 2. Bundle and minify all 11 ES modules into one immutable JS asset
const moduleNames = ['release', 'cinematic-cues', 'media', 'audio', 'atmosphere', 'rain', 'blood', 'parallax', 'ticket', 'site', 'app']
const modules = await Promise.all(moduleNames.map(async name => {
  const source = await readFile(new URL(`src/${name}.js`, root), 'utf8')
  const exports = [...source.matchAll(/^export (?:async\s+function|function|const|let) (\w+)/gm)].map(m => m[1])
  const body = source
    .replace(/^import \{ (.+?) \} from '\.\/([^.]+)\.js'$/gm, (_, names, from) => `const { ${names} } = load(${JSON.stringify(from)})`)
    .replace(/^export /gm, '')
  return `${JSON.stringify(name)}: load => {\n${stripSafeJsWhitespace(rewriteAssetRefs(body))}\nreturn { ${exports.join(', ')} }\n}`
}))

const jsBundle = `(() => {'use strict';const modules={\n${modules.join(',\n')}\n};const cache={};const load=id=>cache[id]??=modules[id](load);load("app");})();`
new Script(jsBundle, { filename: 'dist/assets/app.bundle.js' })
const jsFile = `app.${hash8(jsBundle)}.js`
await writeFile(new URL(jsFile, assetsOut), jsBundle)

// 3. Minify CSS into one cacheable immutable stylesheet (avoiding duplicate CSSOM layout passes)
const rawCss = rewriteAssetRefs(await readFile(new URL('src/styles.css', root), 'utf8'))
const fullMinCss = minifyCss(rawCss)
const cssFile = `styles.${hash8(fullMinCss)}.css`
await writeFile(new URL(cssFile, assetsOut), fullMinCss)

// 4. Transform index.html for production dist/
let html = rewriteAssetRefs(await readFile(new URL('index.html', root), 'utf8'))
  .replace(/^\s*<link rel="modulepreload"[^>]*>\r?\n?/gm, '')
  .replace(
    '<link rel="stylesheet" href="./src/styles.css">',
    `<link rel="stylesheet" href="./assets/${cssFile}">`,
  )
  .replace(
    '<script type="module" src="./src/app.js"></script>',
    `<script defer src="./assets/${jsFile}"></script>`,
  )
await writeFile(new URL('index.html', output), html)

const cssBytes = (await stat(new URL(cssFile, assetsOut))).size
const jsBytes = (await stat(new URL(jsFile, assetsOut))).size
console.log(`Built dist/: index.html, assets/${cssFile} (${cssBytes} B), assets/${jsFile} (${jsBytes} B), ${assetMap.size} fingerprinted assets`)
