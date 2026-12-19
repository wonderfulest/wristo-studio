export function inspectDesign(input: unknown): string[] {
  let config = input
  if (typeof config === 'string') {
    try {
      config = JSON.parse(config)
    } catch {
      return ['Unreadable design JSON']
    }
  }
  if (!config || typeof config !== 'object' || !('elements' in config) || !Array.isArray(config.elements)) return ['No element list available for inspection']
  if (!config.elements.length) return ['Empty design']
  const warnings: string[] = []
  const ids = new Set<string>()
  for (const [i, element] of config.elements.entries()) {
    const id = String(element?.id ?? '').trim()
    const label = String(element?.layerName || id || '#' + (i + 1))
    if (!id || ids.has(id)) warnings.push(label + (id ? ' · Duplicate ID' : ' · Missing ID'))
    if (id) ids.add(id)
    if (!element?.eleType && !element?.type) warnings.push(label + ' · Missing element type')
    for (const field of ['left', 'top', 'x', 'y', 'angle', 'fontSize', 'opacity']) {
      const value = element?.[field]
      if (
        value != null &&
        (!['number', 'string'].includes(typeof value) ||
          String(value).trim() === '' ||
          !Number.isFinite(Number(value)) ||
          (field === 'opacity' && (Number(value) < 0 || Number(value) > 1)) ||
          (field === 'fontSize' && Number(value) <= 0))
      )
        warnings.push(label + ' · Invalid ' + field)
    }
  }
  return warnings
}
