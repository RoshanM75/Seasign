import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import sharp from 'sharp'
import { seed } from '../lib/seed'
import { editable } from '../lib/model'
import { watermark } from '../lib/watermark'

async function render() {
  const out = join('pages-site', 'out')
  const media = join(out, 'media')
  await mkdir(media, { recursive: true })
  await writeFile(join(out, '.nojekyll'), '')
  const wasm = 'sql-wasm-browser.wasm'
  await copyFile(join('node_modules/sql.js/dist', wasm), join(out, wasm))
  await copyFile('node_modules/sql.js/LICENSE', join(out, 'sql-js-LICENSE.txt'))
  await copyFile('lib/migrations/001.sql', join(out, 'schema.txt'))
  for (const work of seed('SGD')) {
    const src = join('demo-assets', work.id)
    const dest = join(media, work.id)
    const print = await readFile(src + '-print.webp')
    await writeFile(dest + '.webp', await watermark(print, false))
    await copyFile(src + '-process.webp', dest + '-process.webp')
    if (editable(work)) {
      await copyFile(src + '-look.webp', dest + '-look.webp')
      await sharp(src + '-look.webp')
        .resize(680)
        .webp()
        .toFile(dest + '-small.webp')
    }
  }
}
render().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
