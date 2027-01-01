export type Position = readonly [number, number]
const rad = Math.PI / 180

export function projectGlobe([lat, lon]: Position) {
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) throw new RangeError('Invalid GPS position')
  const k = Math.floor((lon + 390) / 60) % 6
  const tilt = (lat >= 0 ? 35 : -35) * rad
  const delta = (lon - k * 60) * rad
  const s = Math.sin(tilt),
    c = Math.cos(tilt)
  return { sector: k + (lat >= 0 ? 6 : 0), k, s, c, x: 227 + 182 * Math.cos(lat * rad) * Math.sin(delta), y: 227 - 182 * (c * Math.sin(lat * rad) - s * Math.cos(lat * rad) * Math.cos(delta)) }
}

export function sunlight(position: Position, seconds: number) {
  const { k, s, c } = projectGlobe(position)
  const phase = (2 * Math.PI * (seconds - 1704067200)) / 86400 / 365.2422
  const dec = 0.4091 * Math.sin(phase - 1.39),
    b = phase - 1.395
  const eq = 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b)
  const h = (180 - (seconds % 86400) / 240 - eq / 4 - k * 60) * rad
  const t = Math.cos(dec) * Math.cos(h)
  return [Math.cos(dec) * Math.sin(h), c * Math.sin(dec) - s * t, s * Math.sin(dec) + c * t]
}

async function texture(index: number) {
  const image = new Image()
  image.src = new URL(`./globe/Earth${index}.png`, import.meta.url).href
  await image.decode()
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 454
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(image, 0, 0)
  return ctx.getImageData(0, 0, 454, 454)
}
let cached: { sector: number; images: Promise<ImageData[]> } | undefined
export async function drawGlobe(position: Position, seconds = Date.now() / 1000) {
  const { sector, x, y } = projectGlobe(position)
  const [east, north, front] = sunlight(position, seconds)
  if (cached?.sector !== sector) cached = { sector, images: Promise.all([texture(2 * sector), texture(2 * sector + 1)]) }
  const [day, night] = await cached.images.catch((error) => {
    cached = undefined
    throw error
  })
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 454
  const ctx = canvas.getContext('2d')!
  const frame = ctx.createImageData(454, 454)
  frame.data.set(day.data)
  for (let j = -182; j <= 182; j++)
    for (let i = -182; i <= 182; i++) {
      const z2 = 182 ** 2 - i * i - j * j
      if (z2 < 0) continue
      const t = Math.max(0, Math.min(1, 0.5 + (east * i + north * j + front * Math.sqrt(z2) - 3) / 65))
      const f = t * t * (3 - 2 * t)
      const offset = ((227 - j) * 454 + 227 + i) * 4
      for (let p = offset; p < offset + 3; p++) frame.data[p] = night.data[p] + f * (day.data[p] - night.data[p])
    }
  ctx.putImageData(frame, 0, 0)
  for (const [radius, color] of [
    [6, '#fff'],
    [4, '#ff5424']
  ] as const) {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(x, y, radius, 0, Math.PI * 2)
    ctx.fill()
  }
  return canvas
}
