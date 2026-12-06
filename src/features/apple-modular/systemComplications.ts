import bindings from './systemComplicationBindings.json'
import { slotDefinition, type Position, type TemplateID } from './appleTemplates'

export type SystemComplicationID = keyof typeof bindings
export type ComplicationGroup = '天气' | '健康' | '工具'
export interface SystemComplication {
  id: SystemComplicationID
  name: string
  group: ComplicationGroup
  families: ('circular' | 'rectangular')[]
  color: string
  value: string
  detail: string
  glyph: string
  note: string
}
const onWatch = '数据和偏好由 Apple Watch 上的系统应用管理。'
export const systemComplications: SystemComplication[] = [
  { id: 'weather', name: '天气状况', group: '天气', families: ['rectangular'], color: '#5bc8f4', value: '18°', detail: '晴 · 最高 21° 最低 12°', glyph: 'sun', note: '使用手表天气应用的位置设置。' },
  { id: 'temperature', name: '温度', group: '天气', families: ['circular'], color: '#87dd65', value: '18°', detail: '12° / 21°', glyph: 'temperature', note: onWatch },
  { id: 'uv', name: '紫外线', group: '天气', families: ['circular'], color: '#d697f4', value: '3', detail: 'UV · 中等', glyph: 'gauge', note: onWatch },
  {
    id: 'activity',
    name: '健身记录',
    group: '健康',
    families: ['circular'],
    color: '#ff386e',
    value: '360',
    detail: '活动圆环',
    glyph: 'rings',
    note: '显示用户自己的活动圆环，安装后由系统读取健康数据。'
  },
  { id: 'mindfulness', name: '正念', group: '健康', families: ['circular'], color: '#74dfc6', value: '', detail: '正念', glyph: 'mindfulness', note: onWatch },
  {
    id: 'heart-rate',
    name: '心率',
    group: '健康',
    families: ['rectangular'],
    color: '#ff4d64',
    value: '68',
    detail: '次/分 · 最近一次测量',
    glyph: 'heart',
    note: '当前样本仅包含中央矩形绑定；不提供实时连续测量保证。'
  },
  { id: 'vitals', name: '生命体征', group: '健康', families: ['circular'], color: '#a89aff', value: '', detail: '生命体征', glyph: 'wave', note: onWatch },
  { id: 'timer', name: '计时器', group: '工具', families: ['circular'], color: '#ffac38', value: '', detail: '计时器', glyph: 'timer', note: onWatch },
  { id: 'battery', name: '电池', group: '工具', families: ['circular'], color: '#7ce77f', value: '80', detail: '%', glyph: 'gauge', note: '显示 Apple Watch 电量。' },
  { id: 'date', name: '日期', group: '工具', families: ['circular'], color: '#ff616d', value: '06', detail: '周日', glyph: 'date', note: onWatch },
  {
    id: 'calendar',
    name: '日历',
    group: '工具',
    families: ['rectangular'],
    color: '#ff616d',
    value: '10:30',
    detail: '日程示例 · 会议',
    glyph: 'date',
    note: '沿用系统分享的日历配置；日历来源请在 Watch App 中设置。'
  },
  {
    id: 'world-clock',
    name: '世界时钟',
    group: '工具',
    families: ['circular'],
    color: '#f7f7f7',
    value: '10:09',
    detail: '世界时钟',
    glyph: 'clock',
    note: '城市请在 Watch App 中设置；网页不写入未经验证的城市标识。'
  }
]
export function systemComplication(id: string | undefined) {
  return systemComplications.find((item) => item.id === id)
}
export function supportsPosition(item: SystemComplication, position: Position, template: TemplateID = 'modular') {
  const family = slotDefinition(template, position)?.family
  return (family === 'rectangular' || family === 'circular') && item.families.includes(family)
}
export function nativeSystemComplication(id: SystemComplicationID) {
  // Never mutate the source export or persist arbitrary bundle IDs supplied by a design.
  return JSON.parse(JSON.stringify(bindings[id])) as { binding: Record<string, unknown>; bundleID: string; itemID: number | null; sourceSHA256: string }
}
