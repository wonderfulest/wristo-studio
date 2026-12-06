import { symbolText, type ModularDesign } from './modularDesign'
/** Local schematic. System fonts, actual sizes and accents remain owned by watchOS. */
export async function renderModularPreview(design: ModularDesign): Promise<Uint8Array> {
  const canvas = document.createElement('canvas')
  canvas.width = 416
  canvas.height = 496
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('当前浏览器无法生成预览')
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, 416, 496)
  ctx.fillStyle = '#fb7185'
  ctx.font = '22px sans-serif'
  ctx.textAlign = 'right'
  ctx.fillText('SUN 06', 389, 48)
  ctx.fillStyle = '#fff'
  ctx.font = '72px sans-serif'
  ctx.fillText('10:09', 391, 125)
  const boxes = { topLeft: [18, 35, 98, 98], center: [24, 184, 368, 140], bottomLeft: [18, 365, 110, 110], bottomCenter: [153, 365, 110, 110], bottomRight: [288, 365, 110, 110] }
  const fit = (text: string, max: number) => {
    let out = text
    while (out && ctx.measureText(out).width > max) out = out.slice(0, -1)
    return out === text ? text : out.slice(0, -1) + '…'
  }
  for (const slot of design.slots) {
    const [x, y, w, h] = boxes[slot.position]
    ctx.save()
    ctx.beginPath()
    if (slot.position === 'center') ctx.rect(x, y, w, h)
    else ctx.arc(x + w / 2, y + h / 2, w / 2, 0, 2 * Math.PI)
    ctx.clip()
    ctx.fillStyle = slot.color
    ctx.strokeStyle = slot.color
    ctx.textAlign = slot.position === 'center' ? 'left' : 'center'
    const tx = slot.position === 'center' ? x : x + w / 2
    if (slot.kind === 'symbol') {
      ctx.font = '48px sans-serif'
      ctx.fillText(symbolText[slot.symbol], tx, y + h / 2 + 16)
    } else {
      ctx.font = `${slot.position === 'center' ? 21 : 13}px sans-serif`
      ctx.fillText(fit(slot.title, w - 12), tx, y + 30)
      ctx.font = `600 ${slot.position === 'center' ? 30 : 20}px sans-serif`
      ctx.fillText(fit(slot.kind === 'progress' ? `${Math.round(slot.progress * 100)}%` : slot.text, w - 12), tx, y + 62)
      if (slot.kind === 'progress') {
        ctx.globalAlpha = 0.25
        ctx.fillRect(x + 8, y + h - 20, w - 16, 5)
        ctx.globalAlpha = 1
        ctx.fillRect(x + 8, y + h - 20, (w - 16) * slot.progress, 5)
      }
    }
    ctx.restore()
  }
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('预览生成失败'))), 'image/png'))
  return new Uint8Array(await blob.arrayBuffer())
}
