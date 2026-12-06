import { binaryPlist } from './binaryPlist'
import type { TemplateID } from './appleTemplates'
import type { ModularDesign } from './modularDesign'
/** Native names taken from local Apple shares and the watchOS 26.5 runtime.
 * Compact/Duo have not been round-tripped through Watch; all new exports remain developmental.
 */
export function nativeTemplateFace(template: TemplateID): Record<string, unknown> & { 'face type': string; version: number } {
  const base = { version: 4, forMigration: false }
  switch (template) {
    case 'modular':
      return { ...base, 'face type': 'whistler-digital', 'analytics id': 'whistler-digital', customization: { color: 'multicolor', numerals: 'style 1', background: 'style 1' } }
    case 'x-large':
      return { ...base, 'face type': 'x-large', customization: { color: 'white', numerals: 'style 1', background: 'style 1' } }
    case 'modular-white':
      return { ...base, 'face type': 'whistler-analog', customization: { color: 'white' } }
    case 'modular-black':
      return { ...base, 'face type': 'whistler-analog', customization: { color: 'whistler-black' } }
    case 'meridian':
      return { ...base, 'face type': 'blackcomb', customization: { color: 'multicolor', style: 'style 2' } }
    case 'modular-compact':
      return { ...base, 'face type': 'whistler-subdials', customization: { color: 'white', style: 'style 1' } }
    case 'modular-duo':
      return { ...base, 'face type': 'bundle', 'bundle id': 'com.apple.NTKCloudrakerFaceBundle', customization: { color: 'multicolor' } }
    case 'photos':
      return {
        ...base,
        'face type': 'bundle',
        'bundle id': 'com.apple.NTKParmesanFaceBundle',
        'resource directory': true,
        customization: {
          color: { slots: { 'style-color': 'plain.plain', 'time-color': 'time.glass_05' } },
          content: 'manual',
          numerals: 'style 1',
          position: 'small',
          style: 'natural',
          typeface: 'rounded'
        }
      }
  }
}
export function photoResources(design: ModularDesign): [string, Uint8Array][] {
  if (design.template !== 'photos') return []
  if (!design.photos?.length) throw new Error('请先添加至少一张照片')
  const entries: [string, Uint8Array][] = []
  const imageList = design.photos.map((photo, index) => {
    const filename = `photo-${String(index + 1).padStart(2, '0')}.jpg`
    const bytes = Uint8Array.from(atob(photo.data.split(',')[1]), (c) => c.charCodeAt(0))
    if (bytes[0] !== 255 || bytes[1] !== 216 || bytes[bytes.length - 2] !== 255 || bytes[bytes.length - 1] !== 217) throw new Error('照片不是有效 JPEG')
    entries.push([`Resources/${filename}`, bytes])
    const timeLayout = { alignment: 0, scale: 1 }
    return {
      localIdentifier: `${photo.id.toUpperCase()}/L0/001`,
      preferredTimeLayout: timeLayout,
      layouts: [timeLayout, { baseImageName: filename, imageAOTBrightness: 0, originalCrop: { origin: { x: 0, y: 0 }, size: { width: 552, height: 672 } }, timeLayout, userEdited: false }],
      presentationSize: [0, 0]
    }
  })
  entries.push(['Resources/Images.plist', binaryPlist({ version: 2, imageList })])
  return entries
}
