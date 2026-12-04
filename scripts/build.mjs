import { cp, mkdir, stat } from 'node:fs/promises'
const root = new URL('../', import.meta.url)
const output = new URL('dist/', root)
await mkdir(output, { recursive: true })
for (const file of ['index.html', 'src', 'assets']) {
  await cp(new URL(file, root), new URL(file, output), { recursive: true })
}
for (const file of ['assets/entrance-forest.webp', 'assets/film-grain.png', 'src/app.js']) {
  const { size } = await stat(new URL(file, output))
  console.log(file, size, 'bytes')
}
