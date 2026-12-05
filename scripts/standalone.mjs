import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'

const root = new URL('../', import.meta.url)
const target = resolve(process.argv[2] || 'dist/Blood-Wood-Preview.html')
const read = (path, encoding) => readFile(new URL(path, root), encoding)
const grain = (await read('assets/film-grain.png')).toString('base64')
const styles = (await read('src/styles.css', 'utf8')).replace('../assets/film-grain.png', 'data:image/png;base64,' + grain)
const moduleNames = ['release', 'cinematic-cues', 'audio', 'atmosphere', 'rain', 'blood', 'parallax', 'ticket', 'site', 'app']
const modules = await Promise.all(moduleNames.map(async name => {
  const source = await read('src/' + name + '.js', 'utf8')
  const exports = [...source.matchAll(/^export (?:function|const) (\w+)/gm)].map(match => match[1])
  const body = source
    .replace(/^import \{ (.+?) \} from '\.\/([^.]+)\.js'$/gm, (_, names, from) => 'const { ' + names + ' } = load(' + JSON.stringify(from) + ')')
    .replace(/^export /gm, '')
  return JSON.stringify(name) + ': load => {\n' + body + '\nreturn { ' + exports.join(', ') + ' }\n}'
}))
const bundle = '(() => { const modules = {\n' + modules.join(',\n') +
  '\n}; const cache = {}; const load = id => cache[id] ??= modules[id](load); load("app"); })()'
const poster = (await read('assets/entrance-forest.webp')).toString('base64')
const omPosterWebp = (await read('assets/om-poster.webp')).toString('base64')
const omPosterMobile = (await read('assets/om-poster-mobile.webp')).toString('base64')
const omPosterJpg = (await read('assets/om-poster.jpg')).toString('base64')
const artwork = (await read('assets/blood-wood.jpg')).toString('base64')
const icon = (await read('assets/mark.svg')).toString('base64')
const clip = (await read('private-media/veezha-veera.mp4')).toString('base64')
const page = (await read('index.html', 'utf8'))
  .replace('<link rel="stylesheet" href="./src/styles.css">', () => '<style>' + styles + '</style>')
  .replace('<script type="module" src="./src/app.js"></script>', '')
  .replaceAll('./assets/mark.svg', 'data:image/svg+xml;base64,' + icon)
  .replaceAll('./assets/entrance-forest.webp', 'data:image/webp;base64,' + poster)
  .replaceAll('./assets/om-poster-mobile.webp', 'data:image/webp;base64,' + omPosterMobile)
  .replaceAll('./assets/om-poster.webp', 'data:image/webp;base64,' + omPosterWebp)
  .replaceAll('./assets/om-poster.jpg', 'data:image/jpeg;base64,' + omPosterJpg)
  .replaceAll('./assets/blood-wood.jpg', 'data:image/jpeg;base64,' + artwork)
  .replace('src="./private-media/veezha-veera.mp4"', () => 'src="data:video/mp4;base64,' + clip + '"')
  .replace(', or <a href="./private-media/veezha-veera.mp4">open the original video</a>', '')
  .replace('</body>', () => '<script>' + bundle + '</script></body>')
await mkdir(dirname(target), { recursive: true })
await writeFile(target, page)
console.log('Standalone video preview ready:', target)
