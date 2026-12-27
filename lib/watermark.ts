import sharp from 'sharp'

export async function watermark(source: Buffer, small: boolean) {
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
