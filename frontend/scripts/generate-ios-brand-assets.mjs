import { readFileSync, rmSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

// Regenerate Web, PWA, Apple Touch, iOS, and Android icon & launch assets from the Neta Folded-Ribbon SVG mark.
const sourceStr = readFileSync(new URL('../public/favicon.svg', import.meta.url), 'utf8')
const source = Buffer.from(sourceStr)
// Full-bleed variant for iOS AppIcon (1024×1024 opaque — iOS applies its own squircle mask)
const fullBleedSource = Buffer.from(
  sourceStr
    .replace('x="1" y="1" width="62" height="62" rx="16.5"', 'x="0" y="0" width="64" height="64" rx="0"')
    .replace('x="1" y="1" width="62" height="62" rx="16.5"', 'x="0" y="0" width="64" height="64" rx="0"')
    .replace(/<rect x="1\.5"[^/]+\/>/, ''),
)

const publicFolder = new URL('../public/', import.meta.url)
const iconFolder = new URL('../ios/App/App/Assets.xcassets/AppIcon.appiconset/', import.meta.url)
const splashFolder = new URL('../ios/App/App/Assets.xcassets/Splash.imageset/', import.meta.url)
const androidRes = new URL('../android/app/src/main/res/', import.meta.url)
const BG = '#07090D'

// Web & PWA raster assets
await sharp(source).resize(192, 192).png().toFile(fileURLToPath(new URL('mizan-icon-192.png', publicFolder)))
await sharp(source).resize(512, 512).png().toFile(fileURLToPath(new URL('mizan-icon-512.png', publicFolder)))
await sharp(fullBleedSource).resize(180, 180).flatten({ background: BG }).removeAlpha().png().toFile(fileURLToPath(new URL('apple-touch-icon.png', publicFolder)))
await sharp(fullBleedSource)
  .resize(412, 412)
  .extend({ top: 50, bottom: 50, left: 50, right: 50, background: BG })
  .flatten({ background: BG })
  .removeAlpha()
  .png()
  .toFile(fileURLToPath(new URL('mizan-maskable.png', publicFolder)))

// iOS AppIcon (1024x1024 full-bleed opaque) & 80pt launch marks
await sharp(fullBleedSource).resize(1024, 1024).flatten({ background: BG }).removeAlpha().png().toFile(fileURLToPath(new URL('Mizan-AppIcon-1024.png', iconFolder)))
writeFileSync(new URL('Contents.json', iconFolder), JSON.stringify({ images: [{ filename: 'Mizan-AppIcon-1024.png', idiom: 'universal', platform: 'ios', size: '1024x1024' }], info: { author: 'xcode', version: 1 } }, null, 2) + '\n')

const images = []
for (const scale of [1, 2, 3]) {
  const filename = `mizan-splash${scale === 1 ? '' : `@${scale}x`}.png`
  await sharp(source).resize(80 * scale, 80 * scale).png().toFile(fileURLToPath(new URL(filename, splashFolder)))
  images.push({ filename, idiom: 'universal', scale: `${scale}x` })
}
writeFileSync(new URL('Contents.json', splashFolder), JSON.stringify({ images, info: { author: 'xcode', version: 1 } }, null, 2) + '\n')
rmSync(new URL('AppIcon-512@2x.png', iconFolder), { force: true })
for (const filename of ['splash-2732x2732.png', 'splash-2732x2732-1.png', 'splash-2732x2732-2.png']) rmSync(new URL(filename, splashFolder), { force: true })

// Android mipmap launcher PNG fallbacks (ldpi..xxxhdpi)
const androidSizes = [
  ['ldpi', 36, 81],
  ['mdpi', 48, 108],
  ['hdpi', 72, 162],
  ['xhdpi', 96, 216],
  ['xxhdpi', 144, 324],
  ['xxxhdpi', 192, 432],
]
for (const [density, launcherSize, fgSize] of androidSizes) {
  const dir = new URL(`mipmap-${density}/`, androidRes)
  await sharp(source).resize(launcherSize, launcherSize).png().toFile(fileURLToPath(new URL('ic_launcher.png', dir)))
  await sharp(source).resize(launcherSize, launcherSize).png().toFile(fileURLToPath(new URL('ic_launcher_round.png', dir)))
  const inner = Math.round(fgSize * 0.68)
  const pad = Math.floor((fgSize - inner) / 2)
  const padEnd = fgSize - inner - pad
  await sharp(source)
    .resize(inner, inner)
    .extend({ top: pad, bottom: padEnd, left: pad, right: padEnd, background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toFile(fileURLToPath(new URL('ic_launcher_foreground.png', dir)))
  await sharp({ create: { width: fgSize, height: fgSize, channels: 4, background: BG } })
    .png()
    .toFile(fileURLToPath(new URL('ic_launcher_background.png', dir)))
}

const metadata = await sharp(fileURLToPath(new URL('Mizan-AppIcon-1024.png', iconFolder))).metadata()
if (metadata.width !== 1024 || metadata.height !== 1024 || metadata.hasAlpha) throw new Error('iOS app icon must be 1024×1024 and opaque')
console.log('Generated Neta Web, PWA, Apple Touch, iOS & Android brand icons from public/favicon.svg.')
