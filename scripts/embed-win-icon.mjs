import { rcedit } from 'rcedit'
import { access } from 'fs/promises'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const exePath = join(root, 'dist', 'win-unpacked', 'Protocol.exe')
const iconPath = join(root, 'build', 'icon.ico')

await access(exePath)
await access(iconPath)
await rcedit(exePath, { icon: iconPath })

console.log('Embedded custom icon into', exePath)
