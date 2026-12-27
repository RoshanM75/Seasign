import sharp from 'sharp'
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { check, uid, root, row, run, json, maySee, Problem } from './db'
import { regionSchema, editable, type User } from './model'

const pathFor = (id: string, suffix: string) => join(root, id + '.' + suffix)
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
export async function upload(file: File, edits: unknown, user: User) {
  check(user.role === 'artist')
  check(
    file instanceof File && file.size <= 12 * 1024 * 1024,
    'Choose a JPEG, PNG or WebP up to 12 MB.',
    400,
  )
  const region = regionSchema.parse(edits)
  const raw = Buffer.from(await file.arrayBuffer())
  const photo = sharp(raw, { limitInputPixels: 32000000, failOn: 'error' })
  const meta = await photo.metadata().catch(() => null)
  check(
    meta &&
      ['jpeg', 'png', 'webp'].includes(meta.format) &&
      Math.min(meta.width, meta.height) >= 64,
    'Use a valid JPEG, PNG or WebP, at least 64 px per side and up to 32 megapixels.',
    400,
  )
  const { data, info } = await photo
    .autoOrient()
    .resize({ width: 2800, height: 2800, fit: 'inside', withoutEnlargement: true })
    .flatten({ background: 'white' })
    .removeAlpha()
    .toColourspace('srgb')
    .raw()
    .toBuffer({ resolveWithObject: true })
  const target = rgb(region.target),
    replace = rgb(region.replace)
  for (let i = 0; i < data.length; i += 3) {
    if (region.cleanup && Math.min(data[i], data[i + 1], data[i + 2]) > 224)
      data.fill(255, i, i + 3)
    else if (
      region.layer &&
      Math.hypot(data[i] - target[0], data[i + 1] - target[1], data[i + 2] - target[2]) <=
        region.tolerance
    )
      data.set(replace, i)
  }
  const rotated = await sharp(data, { raw: info })
    .rotate(region.angle, { background: 'white' })
    .png()
    .toBuffer({ resolveWithObject: true })
  const { width, height } = rotated.info,
    left = Math.floor((width * region.crop) / 100),
    top = Math.floor((height * region.crop) / 100)
  const clean = await sharp(rotated.data)
    .extract({ left, top, width: width - left * 2, height: height - top * 2 })
    .webp({ quality: 96 })
    .toBuffer()
  const id = uid()
  await writeFile(pathFor(id, 'raw'), raw, { mode: 0o600 })
  await writeFile(pathFor(id, 'webp'), clean, { mode: 0o600 })
  run('INSERT INTO assets VALUES (?,?,?)', id, user.id, json(region))
  return { id }
}
async function watermark(source: Buffer, small: boolean) {
  const {
    data,
    info: { width, height },
  } = await sharp(source)
    .resize({
      width: small ? 400 : 1000,
      height: small ? 400 : 1000,
      fit: 'inside',
      withoutEnlargement: true,
    })
    .toBuffer({ resolveWithObject: true })
  const size = Math.max(7, Math.round(Math.min(width, height) * 0.027))
  const label = Buffer.from(
    `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg"><defs><pattern id="mark" width="${size * 18}" height="${size * 12}" patternUnits="userSpaceOnUse" patternTransform="rotate(-26)"><text x="0" y="${size * 2}" font-family="sans-serif" font-weight="bold" font-size="${size}" letter-spacing="2" fill="white" stroke="#181918" stroke-width=".6" opacity=".34">SEASIGN</text></pattern></defs><rect width="100%" height="100%" fill="url(#mark)"/><text x="94%" y="93%" text-anchor="end" fill="white" opacity=".76" font-family="sans-serif" font-size="${size}">SEASIGN</text></svg>`,
  )
  return sharp(data)
    .composite([{ input: label }])
    .webp({ quality: 86 })
    .toBuffer()
}
export async function media(id: string, query: URLSearchParams, user: User | null) {
  const work = row('SELECT asset,owner,body FROM works WHERE id=?', id)
  const draft = row('SELECT owner FROM assets WHERE id=? AND owner=?', id, user?.id ?? '')
  check(draft || (work && maySee(id, user)), 'Media unavailable.', 404)
  const asset = work ? String(work.asset) : id
  const isStudy = !!work && JSON.parse(String(work.body)).study
  const type = query.get('type'),
    small = query.has('small')
  if (type === 'original') {
    check(!isStudy && user && user.id === (work || draft)?.owner)
    return { data: await readFile(pathFor(asset, 'raw')), attachment: 'original' }
  }
  if (type === 'look' || type === 'process') {
    check(
      isStudy &&
        (type === 'process' || (asset !== 'check' && editable(JSON.parse(String(work!.body))))),
      'Image unavailable.',
      404,
    )
    const file = await readFile(join(process.cwd(), 'demo-assets', asset + '-' + type + '.webp'))
    return { data: small ? await sharp(file).resize(680).webp().toBuffer() : file }
  }
  if (type) throw new Problem('Media unavailable.', 404)
  const src = await readFile(
    isStudy ? join(process.cwd(), 'demo-assets', asset + '-print.webp') : pathFor(asset, 'webp'),
  )
  if (query.has('ticket')) {
    check(
      user &&
        run(
          'DELETE FROM tickets WHERE token=? AND buyer=? AND work=? AND expires>?',
          query.get('ticket')!,
          user.id,
          id,
          Date.now(),
        ).changes === 1,
    )
    return { data: src, attachment: 'licensed-print.webp' }
  }
  return { data: await watermark(src, small) }
}
