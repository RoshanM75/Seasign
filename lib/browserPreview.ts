import { regionSchema, type Region } from './model'
import { check } from './store'

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))

// Only this downscaled, watermarked rendering enters browser storage.
export async function browserPreview(file: File, edits: Region) {
  check(
    ['image/jpeg', 'image/webp', 'image/png'].includes(file.type) && file.size <= 12 * 1024 * 1024,
    'Choose a JPEG, PNG or WebP up to 12 MB.',
  )
  const e = regionSchema.parse(edits)
  const photo = await createImageBitmap(file).catch(() => null)
  check(photo, 'Unable to read this image. Try another JPEG, PNG or WebP.')
  try {
    const { width: w, height: h } = photo
    check(
      Math.min(w, h) >= 64 && w * h <= 32000000,
      'Use at least 64 px per side and up to 32 megapixels.',
    )
    const radians = (e.angle * Math.PI) / 180
    const cos = Math.abs(Math.cos(radians)),
      sin = Math.abs(Math.sin(radians))
    const width = w * cos + h * sin,
      height = w * sin + h * cos
    const crop = 1 - e.crop / 50
    const scale = Math.min(1, 960 / (Math.max(width, height) * crop))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(width * crop * scale))
    canvas.height = Math.max(1, Math.round(height * crop * scale))
    const ctx = canvas.getContext('2d')
    check(ctx, 'Image editing is unavailable in this browser.')
    ctx.fillStyle = 'white'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.save()
    ctx.translate(canvas.width / 2, canvas.height / 2)
    ctx.rotate(radians)
    ctx.scale(scale, scale)
    ctx.drawImage(photo, -w / 2, -h / 2)
    ctx.restore()
    if (e.cleanup || e.layer) {
      const image = ctx.getImageData(0, 0, canvas.width, canvas.height)
      const pixels = image.data,
        src = rgb(e.target),
        dst = rgb(e.replace)
      for (let i = 0; i < pixels.length; i += 4) {
        const r = pixels[i],
          g = pixels[i + 1],
          b = pixels[i + 2]
        if (e.cleanup && Math.min(r, g, b) > 224) pixels.fill(255, i, i + 3)
        else if (e.layer && Math.hypot(r - src[0], g - src[1], b - src[2]) <= e.tolerance)
          pixels.set(dst, i)
      }
      ctx.putImageData(image, 0, 0)
    }
    ctx.translate(canvas.width / 2, canvas.height / 2)
    ctx.rotate(-Math.PI / 6)
    ctx.fillStyle = 'rgba(255,255,255,.55)'
    ctx.shadowColor = 'rgba(0,0,0,.45)'
    ctx.shadowBlur = 2
    ctx.textAlign = 'center'
    const size = Math.max(9, Math.round(Math.max(canvas.width, canvas.height) / 55))
    ctx.font = 'bold ' + size + 'px sans-serif'
    const radius = Math.hypot(canvas.width, canvas.height) / 2
    for (let x = 0; x < radius; x += size * 10) {
      for (let y = 0; y < radius; y += size * 6) {
        ctx.fillText('SEASIGN', x, y)
        if (x) ctx.fillText('SEASIGN', -x, y)
        if (y) ctx.fillText('SEASIGN', x, -y)
        if (x && y) ctx.fillText('SEASIGN', -x, -y)
      }
    }
    return canvas.toDataURL('image/webp', 0.86)
  } finally {
    photo.close()
  }
}
