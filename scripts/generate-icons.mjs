import pngToIco from 'png-to-ico'
import sharp from 'sharp'
import { writeFile } from 'fs/promises'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const buildDir = join(root, 'build')
const resourcesDir = join(root, 'resources')
const sourcePng = join(buildDir, 'icon.png')
const squarePng = join(buildDir, 'icon-square.png')
const icoPath = join(buildDir, 'icon.ico')

const sizes = [16, 24, 32, 48, 64, 128, 256]

await sharp(sourcePng)
  .resize(512, 512, { fit: 'cover', position: 'centre' })
  .png()
  .toFile(squarePng)

const pngBuffers = await Promise.all(
  sizes.map((size) =>
    sharp(squarePng)
      .resize(size, size)
      .png()
      .toBuffer()
  )
)

const ico = await pngToIco(pngBuffers)
await writeFile(icoPath, ico)
await writeFile(join(resourcesDir, 'icon.ico'), ico)
await writeFile(join(resourcesDir, 'icon.png'), pngBuffers.at(-1))

console.log('Generated icon.ico with sizes:', sizes.join(', '))
