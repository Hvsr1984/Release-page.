import { readdir } from 'node:fs/promises'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
for (const directory of ['src/', 'scripts/']) {
  const url = new URL('../' + directory, import.meta.url)
  for (const file of await readdir(url, { recursive: true })) {
    if (!/\.(m?js)$/.test(file)) continue
    const check = spawnSync(process.execPath, ['--check', fileURLToPath(new URL(file.replaceAll('\\', '/'), url))], { stdio: 'inherit' })
    if (check.status) process.exit(check.status)
  }
}
console.log('JavaScript syntax checks passed')
