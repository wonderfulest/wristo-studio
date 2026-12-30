import { complicationImageUrl, loadComplicationImage } from './complicationImages'
import { photoAppearance, photoFonts, photoSample } from './photoAppearance'
import { appleTemplate, meridianTicks, slotDefinition } from './appleTemplates'
import { systemComplication } from './systemComplications'
import { symbolText, type ModularDesign } from './modularDesign'
/** Local schematic. System fonts, actual sizes and accents remain owned by watchOS. */
export async function renderModularPreview(design: ModularDesign): Promise<Uint8Array> {
  const canvas = document.createElement('canvas')
  canvas.width = 416
  canvas.height = 496
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('当前浏览器无法生成预览')
  ctx.scale(416 / 308, 496 / 368)
  const template = appleTemplate(design.template)
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, 308, 368)
  if (design.photos?.[0]) {
    const img = new Image()
    img.src = design.photos[0].data
    await img.decode()
    ctx.drawImage(img, 0, 0, 308, 368)
  }
  const meridian = template.id === 'meridian'
  if (meridian) {
    ctx.save()
    ctx.fillStyle = '#eeeef0'
    ctx.beginPath()
    ctx.roundRect(0, 0, 308, 368, 64)
    ctx.fill()
    for (const tick of meridianTicks) {
      ctx.strokeStyle = tick.hour ? '#111' : '#99999e'
      ctx.lineWidth = tick.hour ? 5.5 : 1.5
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(tick.x1, tick.y1)
      ctx.lineTo(tick.x2, tick.y2)
      ctx.stroke()
    }
    ctx.restore()
  } else if (template.dial) {
    const [x, y, r] = template.dial
    ctx.fillStyle = template.light ? '#f1f0e9' : '#141416'
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
    for (let i = 0; i < 60; i++) {
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate((i * Math.PI) / 30)
      ctx.strokeStyle = template.light ? '#454545' : '#d4d4d4'
      ctx.lineWidth = i % 5 ? 1 : 3
      ctx.beginPath()
      ctx.moveTo(0, -r + 5)
      ctx.lineTo(0, -r + (i % 5 ? 9 : 16))
      ctx.stroke()
      ctx.restore()
    }
  }
  if (template.clock === 'photos') {
    const a = photoAppearance(design)
    await document.fonts?.load(`700 94px ${photoFonts[a.font]}`)
    ctx.fillStyle = a.color
    ctx.textAlign = 'center'
    ctx.font = '500 20px sans-serif'
    ctx.fillText(photoSample(a.top), 154, 52)
    ctx.font = `700 94px ${photoFonts[a.font]}`
    ctx.fillText('10:58', 154, 138, 270)
    ctx.font = '500 20px sans-serif'
    ctx.fillText(photoSample(a.bottom), 154, 180)
  } else if (template.time) {
    const [x, y, size] = template.time
    ctx.fillStyle = '#fff'
    ctx.textAlign = 'center'
    if (design.showDate) {
      ctx.font = '14px sans-serif'
      ctx.fillText('WED 2', x, y + 14)
    }
    ctx.font = `500 ${size}px sans-serif`
    ctx.fillText('10:10', x, y + size + (design.showDate ? 19 : 0))
  }
  const previewImages = await Promise.all(design.slots.map(slot => {
    const url = slot.source === 'system' ? complicationImageUrl(slot.systemId, slotDefinition(design.template, slot.position)?.family) : undefined
    return url ? loadComplicationImage(url) : Promise.resolve(undefined)
  }))
  const fit = (text: string, max: number) => {
    let out = text
    while (out && ctx.measureText(out).width > max) out = out.slice(0, -1)
    return out === text ? text : out.slice(0, -1) + '…'
  }
  for (const original of design.slots) {
    if (original.source === 'off') continue
    const item = original.source === 'system' ? systemComplication(original.systemId) : undefined
    const slot = item ? { ...original, kind: 'text', title: item.name, text: item.value || item.detail, color: item.color } : original
    const def = slotDefinition(design.template, slot.position)!
    const [x, y, w, h] = def.box
    if (meridian) {
      ctx.fillStyle = '#000'
      ctx.beginPath()
      ctx.arc(x + w / 2, y + h / 2, w / 2, 0, 2 * Math.PI)
      ctx.fill()
    }
    const image = previewImages[design.slots.indexOf(original)]
    if (image) {
      const scale = Math.min(w / image.naturalWidth, h / image.naturalHeight)
      const iw = image.naturalWidth * scale, ih = image.naturalHeight * scale
      ctx.drawImage(image, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih)
      continue
    }
    const rectangular = def.family === 'rectangular'
    ctx.save()
    ctx.beginPath()
    if (rectangular) ctx.rect(x, y, w, h)
    else ctx.arc(x + w / 2, y + h / 2, w / 2, 0, 2 * Math.PI)
    ctx.clip()
    ctx.fillStyle = slot.color
    ctx.strokeStyle = slot.color
    ctx.textAlign = rectangular ? 'left' : 'center'
    const tx = rectangular ? x : x + w / 2
    if (slot.kind === 'symbol') {
      ctx.font = '48px sans-serif'
      ctx.fillText(symbolText[slot.symbol], tx, y + h / 2 + 16)
    } else {
      ctx.font = `${rectangular ? 21 : 13}px sans-serif`
      ctx.fillText(fit(slot.title, w - 12), tx, y + (meridian ? 29 : 30))
      ctx.font = `600 ${rectangular ? 30 : 20}px sans-serif`
      ctx.fillText(fit(slot.kind === 'progress' ? `${Math.round(slot.progress * 100)}%` : slot.text, w - 12), tx, y + (meridian ? 51 : 62))
      if (slot.kind === 'progress') {
        ctx.globalAlpha = 0.25
        ctx.fillRect(x + 8, y + h - 20, w - 16, 5)
        ctx.globalAlpha = 1
        ctx.fillRect(x + 8, y + h - 20, (w - 16) * slot.progress, 5)
      }
    }
    ctx.restore()
  }
  if (template.dial) {
    const [x, y, r] = template.dial
    for (const [angle, length, width] of [
      [305, 0.5, 7],
      [60, 0.75, 5]
    ]) {
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate((angle * Math.PI) / 180)
      if (meridian) {
        ctx.strokeStyle = '#fff'
        ctx.lineWidth = width + 3
        ctx.lineCap = 'round'
        ctx.beginPath()
        ctx.moveTo(0, 8)
        ctx.lineTo(0, -r * length)
        ctx.stroke()
      }
      ctx.strokeStyle = template.light ? '#161616' : '#fff'
      ctx.lineWidth = width
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(0, 8)
      ctx.lineTo(0, -r * length)
      ctx.stroke()
      ctx.restore()
    }
    ctx.strokeStyle = '#fa5555'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    if (meridian) {
      ctx.moveTo(x, y - 16)
      ctx.lineTo(x, y + 164)
    } else {
      ctx.moveTo(x - r * 0.86, y)
      ctx.lineTo(x + 18, y)
    }
    ctx.stroke()
    if (meridian) {
      ctx.fillStyle = '#ed4642'
      ctx.beginPath()
      ctx.arc(x, y, 4, 0, 2 * Math.PI)
      ctx.fill()
    }
  }
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('预览生成失败'))), 'image/png'))
  return new Uint8Array(await blob.arrayBuffer())
}
