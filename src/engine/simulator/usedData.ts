import { DEFAULT_EXPRESSION_TOKEN_CATALOG as catalog } from '@/engine/expression/tokenCatalog'
import { COMPACT_TOKEN_SIMULATION_KEYS as keys } from '@/utils/dataSimulator'
import type { ExpressionTokenDefinition } from '@/engine/expression/types'

const implicit: Record<string, string[]> = {
  hourHand: ['tm6'], minuteHand: ['tm8'], secondHand: ['tm9'],
  battery: ['ds3'], alarms: ['ds1'], notification: ['ds2'], bluetooth: ['wr.bluetoothConnected'],
  disturb: ['wr.dnd'], moon: ['as3.1'], weather: ['w01'], windDirection: ['w11'], moveBar: ['ai11'],
}
const timeCodes = [
  ['tm6', 'tm8'], ['tm6', 'tm8', 'tm9'], ['tm6'], ['tm8'], ['tm9'], ['tm6'], ['tm8'],
  ['tm10'], ['tm10'], ['tm6.1'], ['tm6.2'], ['tm8.1'], ['tm8.2'], [], ['tm10.1'],
]
export interface DataBinding { key: string; label?: string; fallback?: string; simulated?: boolean }
export interface UsedData extends DataBinding { token?: ExpressionTokenDefinition; layers: Map<string, string> }
export interface SourceLayer {
  id: string
  name: string
  config: Record<string, unknown>
  binding?: DataBinding
}

export function collectUsedData(sources: SourceLayer[]) {
  const rows = new Map<string, UsedData>()
  for (const { id, name, config, binding } of sources) {
    function add(item: DataBinding, token?: ExpressionTokenDefinition) {
      const row = rows.get(item.key) ?? { ...item, layers: new Map<string, string>() }
      if (token) row.token = token
      row.layers.set(id, name)
      rows.set(item.key, row)
    }
    function code(value: string) {
      const token = catalog.getByCode(value)
      const base = ({ 'ds3.1': 'ds3', 'ds3.3': 'ds3', 'ds330.1': 'ds330', 'ds331.1': 'ds331',
        'w08.1': 'w08', 'w09.1': 'w09', 'w10.1': 'w10' } as Record<string, string>)[value]
      if (base) code(base)
      if (token) add({ key: keys[value] || token.id, simulated: !!keys[value] }, token)
    }
    const type = String(config.eleType)
    if (binding) {
      const match = Object.keys(keys).find(k => keys[k] === binding.key)
      add(binding, match ? catalog.getByCode(match) : undefined)
    }
    for (const key of implicit[type] || []) code(key)
    if (type === 'time') (timeCodes[Number(config.formatter ?? 0)] ?? []).forEach(code)
    if (type === 'date' && config.dateFormatMode !== 'custom') add({ key: 'calendar' })
    if (config.calendarSource) code(config.calendarSource === 'weekday' ? 'tm5' : config.calendarSource === 'month' ? 'tm2' : 'tm3')
    if (type.endsWith('SunEvents')) {
      add({ key: 'sunrise', simulated: true })
      add({ key: 'sunset', simulated: true })
    }
    if (type === 'zoneMetric' && !binding) code(config.zonePreset === 'sedentary' ? 'ai11' : 'ds9')
    function scan(value: unknown, field = '') {
      if (typeof value === 'string' && ['source', 'textTemplate', 'text', 'dateTemplate', 'expression'].includes(field)) {
        for (const match of value.replace(/"(?:\\.|[^"\\])*"/g, '').matchAll(/\(([\w.]+)\)/g)) code(match[1])
      } else if (value && typeof value === 'object') {
        const node = value as Record<string, unknown>
        if (node.type === 'token') code(catalog.getById(String(node.tokenId))?.code ?? String(node.code))
        for (const [key, child] of Object.entries(node)) scan(child, key)
      }
    }
    scan(config)
  }
  return [...rows.values()]
}
