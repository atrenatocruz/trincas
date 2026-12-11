import sharp from 'sharp'
import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const __dirname = dirname(fileURLToPath(import.meta.url))
const outDir = join(__dirname, '..', 'public', 'icons')
mkdirSync(outDir, { recursive: true })

const jobs = [
  { src: 'icon-source.svg', out: 'icon-192.png', size: 192 },
  { src: 'icon-source.svg', out: 'icon-512.png', size: 512 },
  { src: 'icon-maskable-source.svg', out: 'icon-maskable-512.png', size: 512 },
  { src: 'icon-source.svg', out: 'apple-touch-icon.png', size: 180 },
]

for (const job of jobs) {
  await sharp(join(__dirname, job.src))
    .resize(job.size, job.size)
    .png()
    .toFile(join(outDir, job.out))
  console.log('wrote', job.out)
}

// App iOS (Capacitor): ícone 1024 sem transparência (a App Store recusa alfa) e ecrã de arranque liso.
const iosAssets = join(__dirname, '..', 'ios', 'App', 'App', 'Assets.xcassets')
await sharp(join(__dirname, 'icon-maskable-source.svg'))
  .resize(1024, 1024)
  .flatten({ background: '#2F4A3C' })
  .removeAlpha()
  .png()
  .toFile(join(iosAssets, 'AppIcon.appiconset', 'AppIcon-512@2x.png'))
console.log('wrote ios AppIcon')
for (const name of ['splash-2732x2732.png', 'splash-2732x2732-1.png', 'splash-2732x2732-2.png']) {
  await sharp({ create: { width: 2732, height: 2732, channels: 3, background: '#2F4A3C' } })
    .png()
    .toFile(join(iosAssets, 'Splash.imageset', name))
}
console.log('wrote ios splash')
