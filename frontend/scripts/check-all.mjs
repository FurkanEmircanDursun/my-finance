import { spawnSync } from 'node:child_process'
import { existsSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const frontendDir = fileURLToPath(new URL('..', import.meta.url))
const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm'

const STEPS = [
  ['run', 'typecheck'],
  ['run', 'rc:validate'],
  ['run', 'test'],
  ['run', 'build'],
  ['run', 'ios:validate'],
]

for (const args of STEPS) {
  console.log(`\n=== npm ${args.join(' ')} ===`)
  const res = spawnSync(npmCmd, args, {
    cwd: frontendDir,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  })
  if (res.status !== 0) {
    process.exit(res.status ?? 1)
  }
}

const assetsDir = join(frontendDir, 'dist', 'assets')
if (existsSync(assetsDir)) {
  const files = readdirSync(assetsDir)
    .filter((name) => /\.(js|mjs|css)$/.test(name))
    .map((name) => ({ name, size: statSync(join(assetsDir, name)).size }))
    .sort((a, b) => b.size - a.size)

  console.log('\n=== Top Dist Assets (KB) ===')
  for (const f of files.slice(0, 15)) {
    console.log(`${(f.size / 1024).toFixed(1).padStart(8)} KB  ${f.name}`)
  }
  const appJs = files.find((f) => /^app-.*\.js$/.test(f.name))
  const appCss = files.find((f) => /^app-.*\.css$/.test(f.name))
  if (appJs || appCss) {
    console.log(
      `\nEntry summary: app.js=${appJs ? (appJs.size / 1024).toFixed(1) : '?'} KB | app.css=${appCss ? (appCss.size / 1024).toFixed(1) : '?'} KB`,
    )
  }
}

console.log('\nAll Neta frontend checks passed.')
