import { gpsPreview } from '@/engine/expression/gpsPosition'
import { weatherPreview } from './weatherPreview'
import type { AppLanguage } from '@/types/localization'
// 简单数据模拟引擎：根据数据名称返回一个模拟值
// 参考 Monkey C 中的 DataFetcher/DataProvider，但这里不做缓存和复杂逻辑
import { resolveTokenTemplate } from '@/engine/expression/textTemplateTokens'
import { DEFAULT_EXPRESSION_TOKEN_CATALOG } from '@/engine/expression/tokenCatalog'
import { TOKEN_DISPLAY_UNIT_EXAMPLES } from '@/engine/expression/practicalTokenDefinitions'

export interface SimulatedData {
  /** 用于界面显示的字符串 */
  display: string
  /** 可选的数值逻辑值 */
  numeric?: number | null
  /** 可选的多个数值逻辑值，例如温度范围的两个端点 */
  numericValues?: readonly number[]
  /** 单位，例如 bpm、%、km 等 */
  unit?: string
  /** 简短标签，方便调试 */
  label?: string
}

export type DataSimulatorScenario = 'default' | 'long-text' | 'missing-data' | 'low-battery'

let activeScenario: DataSimulatorScenario = 'default'

export function setDataSimulatorScenario(scenario: DataSimulatorScenario): void {
  activeScenario = scenario
}

export function getDataSimulatorScenario(): DataSimulatorScenario {
  return activeScenario
}

function scenarioData(key: string): SimulatedData | null {
  if (activeScenario === 'missing-data' && ["racePredictor5k", "racePredictor10k", "racePredictorHalfMarathon", "racePredictorMarathon"].includes(key)) {
    return { display: '--:--', numeric: null, unit: '' }
  }
  if (activeScenario === 'low-battery' && (key === 'battery' || key === 'batteryDays' || key === 'batteryInDays')) {
    return key === 'battery'
      ? { display: '12', numeric: 12, unit: '%', label: 'BAT' }
      : { display: '1.2', numeric: 1.2, unit: 'd', label: 'BAT DAYS' }
  }
  if (activeScenario === 'missing-data' && ['clouds', 'dewPoint', 'weatherPressure', 'uvIndex', 'visibility', 'windDirectionText', 'windDeg', 'humidity', 'recoveryTime', 'heart', 'hr', 'weather', 'wthr', 'temperature', 'temp', 'weatherDescription', 'weatherDesc'].includes(key)) {
    return { display: '--', numeric: null, unit: '', label: 'UNAVAILABLE' }
  }
  if (activeScenario === 'long-text' && ['quote', 'qt', 'location', 'loc', 'weatherDescription', 'weatherDesc'].includes(key)) {
    return { display: 'A very long localized preview value for layout verification', unit: '', label: 'LONG TEXT' }
  }
  return null
}

type SimState = {
  hr: number
  steps: number
  calories: number
  floors: number
  floorsDescended: number
  distanceKm: number
  altitudeM: number
  temperatureC: number
  feelsLikeC: number
  temperatureHighC: number
  temperatureLowC: number
  sensorTemperatureC: number
  battery: number
  batteryDays: number
  runningVo2Max: number
  cyclingVo2Max: number
  notifications: number
  alarms: number
  humidity: number
  precipitationChanceCurrent: number
  precipitationChanceNextHour: number
  precipitationChanceToday: number
  windSpeed: number
  windDeg: number
  pm25: number
  pm10: number
  aqi: number
  recoveryTime: number
  bodyBattery: number
  stress: number
  sedentaryMinutes: number
}

const liveState: SimState = {
  hr: 78,
  steps: 8432,
  calories: 1956,
  floors: 12,
  floorsDescended: 8,
  distanceKm: 5.2,
  altitudeM: 328,
  temperatureC: 24,
  feelsLikeC: 27,
  temperatureHighC: 29,
  temperatureLowC: 18,
  sensorTemperatureC: 23,
  battery: 84,
  batteryDays: 8.4,
  runningVo2Max: 52,
  cyclingVo2Max: 55,
  notifications: 5,
  alarms: 2,
  humidity: 48,
  precipitationChanceCurrent: 35,
  precipitationChanceNextHour: 42,
  precipitationChanceToday: 55,
  windSpeed: 3.6,
  windDeg: 135,
  pm25: 18,
  pm10: 32,
  aqi: 32,
  recoveryTime: 24,
  bodyBattery: 72,
  stress: 21,
  sedentaryMinutes: 36
}

export const previewRanges = {
  hr: [30, 240],
  steps: [0, 99999],
  battery: [0, 100],
  calories: [0, 9999],
  stress: [0, 100],
  bodyBattery: [0, 100]
} as const
export type PreviewMetric = keyof typeof previewRanges

// The live generator keeps ticking behind manual values. Removing a pin
// resumes live data without writing preview values into the design.
let pins: Partial<Record<PreviewMetric, number>> = {}
export function pinPreviewMetric(key: PreviewMetric, value: number | null) {
  if (value == null) delete pins[key]
  else if (Number.isFinite(value)) pins[key] = clamp(Math.round(value), previewRanges[key][0], previewRanges[key][1])
}
export function getPreviewPins() {
  return { ...pins }
}
export function clearPreviewPins() {
  pins = {}
}
function previewState(): SimState {
  if (!Object.keys(pins).length) return liveState
  const state = { ...liveState, ...pins }
  if (pins.steps != null) state.distanceKm = state.steps / 1600
  if (pins.battery != null) state.batteryDays = state.battery / 10
  return state
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n))
}

function randInt(min: number, max: number): number {
  const a = Math.min(min, max)
  const b = Math.max(min, max)
  return Math.floor(a + Math.random() * (b - a + 1))
}

function formatInt(n: number): string {
  return String(Math.round(Number(n)))
}

function formatFloat(n: number, digits: number = 1): string {
  const v = Number(n)
  if (!Number.isFinite(v)) return String(n)
  return v.toFixed(digits)
}

export function tickSimulatedData(): void {
  chartFrame.clear()
  const simState = liveState
  simState.steps = Math.max(0, simState.steps + randInt(0, 9))
  simState.hr = clamp(simState.hr + randInt(-2, 3), 55, 165)
  simState.calories = Math.max(0, simState.calories + randInt(0, 3))
  simState.floors = Math.max(0, simState.floors + (Math.random() < 0.02 ? 1 : 0))
  simState.floorsDescended = Math.max(0, simState.floorsDescended + (Math.random() < 0.02 ? 1 : 0))
  simState.distanceKm = Math.max(0, simState.steps / 1600)
  simState.temperatureC = clamp(simState.temperatureC + randInt(-1, 1), -30, 50)
  simState.feelsLikeC = clamp(simState.temperatureC + 3, -30, 55)
  simState.temperatureHighC = Math.max(simState.temperatureC + 2, simState.temperatureHighC + randInt(-1, 1))
  simState.temperatureLowC = Math.min(simState.temperatureC - 2, simState.temperatureLowC + randInt(-1, 1))
  simState.sensorTemperatureC = clamp(simState.temperatureC + randInt(-2, 2), -30, 50)

  simState.battery = clamp(simState.battery - (Math.random() < 0.01 ? 1 : 0), 0, 100)
  simState.batteryDays = clamp(simState.battery / 10, 0, 10)
  simState.notifications = clamp(simState.notifications + (Math.random() < 0.05 ? 1 : 0), 0, 99)
  simState.alarms = clamp(simState.alarms + (Math.random() < 0.01 ? 1 : 0), 0, 20)

  simState.humidity = clamp(simState.humidity + randInt(-1, 1), 0, 100)
  simState.precipitationChanceCurrent = clamp(simState.precipitationChanceCurrent + randInt(-2, 2), 0, 100)
  simState.precipitationChanceNextHour = clamp(simState.precipitationChanceNextHour + randInt(-2, 2), 0, 100)
  simState.precipitationChanceToday = clamp(simState.precipitationChanceToday + randInt(-1, 1), 0, 100)
  simState.windSpeed = clamp(simState.windSpeed + randInt(-1, 1) * 0.1, 0, 20)
  simState.windDeg = (simState.windDeg + randInt(-5, 5) + 360) % 360

  simState.pm25 = clamp(simState.pm25 + randInt(-1, 2), 0, 300)
  simState.pm10 = clamp(simState.pm10 + randInt(-1, 2), 0, 500)
  simState.aqi = clamp(simState.aqi + randInt(-2, 3), 0, 500)

  simState.bodyBattery = clamp(simState.bodyBattery + randInt(-1, 1), 0, 100)
  simState.stress = clamp(simState.stress + randInt(-2, 2), 0, 100)
  simState.sedentaryMinutes = clamp(simState.sedentaryMinutes + (Math.random() < 0.7 ? 1 : 0), 0, 180)
}

/**
 * 根据数据名称返回一条模拟数据
 *
 * 这里只做非常轻量的映射，用于设计器中的预览效果
 */
export function getSimulatedDataByName(name: string, now: Date = new Date(), language: AppLanguage = 'eng'): SimulatedData {
  const simState = previewState()
  const key = name.trim()
  if (language === 'zhs' && (key === 'weatherDescription' || key === 'weatherDesc') && activeScenario !== 'missing-data') {
    return { display: activeScenario === 'long-text' ? '或雨夹雪' : '少云', unit: '' }
  }
  const scenarioValue = scenarioData(key)
  if (scenarioValue) return scenarioValue

  switch (key) {
    // 心率
    case 'heart':
    case 'hr':
      return { display: String(simState.hr), numeric: simState.hr, unit: 'bpm', label: 'HR' }

    // 告警数量
    case 'alarms':
      return { display: String(simState.alarms), numeric: simState.alarms, unit: '', label: 'ALARMS' }

    // 通知数量
    case 'notifications':
      return { display: String(simState.notifications), numeric: simState.notifications, unit: '', label: 'NOTIF' }

    // 步数
    case 'steps':
      return { display: formatInt(simState.steps), numeric: simState.steps, unit: 'steps', label: 'STEPS' }

    // 卡路里
    case 'activeCalories': {
      const active = Math.max(0, simState.calories - 1526)
      return { display: formatInt(active), numeric: active, unit: 'kcal', label: 'ACAL' }
    }
    case 'calories':
      return { display: formatInt(simState.calories), numeric: simState.calories, unit: 'kcal', label: 'CAL' }

    // 楼层
    case 'floors':
      return { display: String(simState.floors), numeric: simState.floors, unit: 'floors', label: 'FLOORS' }
    case 'floorsDescended':
      return {
        display: String(simState.floorsDescended),
        numeric: simState.floorsDescended,
        unit: 'floors',
        label: 'FLOORS DOWN'
      }

    // 距离
    case 'distance':
      return { display: formatFloat(simState.distanceKm, 1), numeric: simState.distanceKm, unit: 'km', label: 'DIST' }

    // 海拔
    case 'altitude':
      return { display: String(simState.altitudeM), numeric: simState.altitudeM, unit: 'm', label: 'ALT' }

    // 静息心率
    case 'restingHeart':
      return { display: '62', numeric: 62, unit: 'bpm', label: 'RHR' }

    // 电池
    case 'battery':
      return { display: String(simState.battery), numeric: simState.battery, unit: '%', label: 'BAT' }

    // 呼吸率
    case 'respiration':
    case 'resp':
      return { display: '15', numeric: 15, unit: 'brpm', label: 'RESP' }

    // 位置 & 地点
    case 'location':
    case 'loc':
      return { display: 'Shanghai', unit: '', label: 'LOC' }
    case 'position':
    case 'pos':
      return { display: '31.23, 121.47', unit: '', label: 'POS' }

    // 天气描述
    case 'weatherDescription':
    case 'weatherDesc':
      return { display: weatherPreview('Sunny'), unit: '', label: 'WEATHER' }

    // 温度
    case 'weather':
    case 'wthr':
      return { display: String(simState.temperatureC), numeric: simState.temperatureC, unit: '°C', label: 'WEATHER' }
    case 'temperature':
    case 'temp':
      return { display: String(simState.temperatureC), numeric: simState.temperatureC, unit: '°C', label: 'TEMP' }
    case 'feelsLikeTemperature':
    case 'feelsLike':
    case 'feel':
      return { display: String(simState.feelsLikeC), numeric: simState.feelsLikeC, unit: '°C', label: 'FEELS' }
    case 'temperatureHigh':
    case 'tempHigh':
    case 'high':
      return { display: String(simState.temperatureHighC), numeric: simState.temperatureHighC, unit: '°C', label: 'HIGH' }
    case 'temperatureLow':
    case 'tempLow':
    case 'low':
      return { display: String(simState.temperatureLowC), numeric: simState.temperatureLowC, unit: '°C', label: 'LOW' }
    case 'temperatureRange':
    case 'tempRange':
      return {
        display: `${simState.temperatureLowC}/${simState.temperatureHighC}`,
        numericValues: [simState.temperatureLowC, simState.temperatureHighC],
        unit: '°C',
        label: 'RANGE'
      }
    case 'sensorTemperature':
    case 'sensorTemp':
      return {
        display: String(simState.sensorTemperatureC),
        numeric: simState.sensorTemperatureC,
        unit: '°C',
        label: 'SENSOR_TEMP'
      }

    // 湿度
    case 'humidity':
    case 'hum':
      return { display: String(simState.humidity), numeric: simState.humidity, unit: '%', label: 'HUM' }

    case 'precipitationChanceCurrent':
      return { display: String(simState.precipitationChanceCurrent), numeric: simState.precipitationChanceCurrent, unit: '%', label: 'PRECIP' }
    case 'precipitationChanceNextHour':
      return { display: String(simState.precipitationChanceNextHour), numeric: simState.precipitationChanceNextHour, unit: '%', label: 'NEXT PRECIP' }
    case 'precipitationChanceToday':
      return { display: String(simState.precipitationChanceToday), numeric: simState.precipitationChanceToday, unit: '%', label: 'TODAY PRECIP' }

    // 风速 / 风向（角度）
    case 'windSpeed':
    case 'wind':
      return { display: formatFloat(simState.windSpeed, 1), numeric: simState.windSpeed, unit: 'm/s', label: 'WIND' }
    case 'windDeg':
    case 'wdeg':
      return { display: String(simState.windDeg), numeric: simState.windDeg, unit: 'deg', label: 'WIND_DEG' }

    // 云量
    case 'clouds':
    case 'cld':
      return { display: '40', numeric: 40, unit: '%', label: 'CLOUDS' }

    case 'dewPoint': return { display: '12', numeric: 12, unit: '°C', label: 'DEW' }
    case 'weatherPressure': return { display: '1013', numeric: 101325, unit: 'hPa', label: 'PRESS' }
    case 'uvIndex': return { display: '4.2', numeric: 4.2, unit: '', label: 'UV' }
    case 'visibility': return { display: '10000', numeric: 10000, unit: 'm', label: 'VIS' }
    case 'windDirectionText': return { display: ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.floor((simState.windDeg + 22.5) / 45) % 8], unit: '', label: 'WIND' }

    // AQI
    case 'aqi':
      return { display: String(simState.aqi), numeric: simState.aqi, unit: '', label: 'AQI' }
    case 'pm25':
      return { display: String(simState.pm25), numeric: simState.pm25, unit: 'µg/m³', label: 'PM2_5' }
    case 'pm10':
      return { display: String(simState.pm10), numeric: simState.pm10, unit: 'µg/m³', label: 'PM10' }

    // 身体电量 / 压力
    case 'recoveryTime':
      return { display: String(simState.recoveryTime), numeric: simState.recoveryTime, unit: 'h', label: 'TTR' }

    case 'bodyBattery':
    case 'bb':
      return { display: String(simState.bodyBattery), numeric: simState.bodyBattery, unit: '%', label: 'BODY' }

    case 'batteryDays':
    case 'batteryInDays':
      return {
        display: formatFloat(simState.batteryDays, 1),
        numeric: simState.batteryDays,
        unit: 'd',
        label: 'BAT DAYS'
      }
    case 'runningVo2Max':
      return {
        display: String(simState.runningVo2Max),
        numeric: simState.runningVo2Max,
        unit: 'ml/kg/min',
        label: 'RUN VO2'
      }
    case 'cyclingVo2Max':
      return {
        display: String(simState.cyclingVo2Max),
        numeric: simState.cyclingVo2Max,
        unit: 'ml/kg/min',
        label: 'BIKE VO2'
      }
    case 'stress':
      return { display: String(simState.stress), numeric: simState.stress, unit: '', label: 'STRESS' }
    case 'sedentary':
    case 'sedentaryMinutes':
    case 'moveBar':
      return { display: String(simState.sedentaryMinutes), numeric: simState.sedentaryMinutes, unit: 'min', label: 'MOVE' }

    // 日出 / 日落
    case 'sunrise':
    case 'sr':
      return { display: '06:42', unit: '', label: 'sunrise' }
    case 'sunset':
    case 'ss':
      return { display: '18:12', unit: '', label: 'sunset' }
    case 'trueSolarTime':
    case 'solarTime':
      return { display: '12:07', unit: '', label: 'SOLAR' }
    case 'sunriseSunset': {
      const seconds = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds()
      const sunriseSeconds = 6 * 3600 + 42 * 60
      const sunsetSeconds = 18 * 3600 + 12 * 60
      return seconds >= sunriseSeconds && seconds < sunsetSeconds
        ? { display: '18:12', unit: '', label: 'sunset' }
        : { display: '06:42', unit: '', label: 'sunrise' }
    }

    // 名言 / 文本
    case 'quote':
    case 'qt':
      return {
        display: "Take care of your body. It's the only place you have to live.",
        unit: '',
        label: 'QUOTE'
      }

    // 用户配置的入睡时间
    case 'sleep':
      return { display: '22:30', numeric: 81000, unit: '', label: 'BDTM' }
    case 'racePredictor5k':
      return { display: '21:48', numeric: 1308, unit: '', label: '5K' }
    case 'racePredictor10k':
      return { display: '45:30', numeric: 2730, unit: '', label: '10K' }
    case 'racePredictorHalfMarathon':
      return { display: '1:41:12', numeric: 6072, unit: '', label: 'HALF' }
    case 'racePredictorMarathon':
      return { display: '3:32:05', numeric: 12725, unit: '', label: 'FULL' }
    case 'sleepScore':
      return { display: '86', numeric: 86, unit: '', label: 'SLPS' }

    // 日期 / 时间相关
    case 'year':
    case 'yy':
      return { display: '2025', numeric: 2025, unit: '', label: 'YEAR' }
    case 'month':
    case 'mm':
      return { display: 'DEC', numeric: 12, unit: '', label: 'MONTH' }
    case 'day':
    case 'dd':
      return { display: '28', numeric: 28, unit: '', label: 'DAY' }
    case 'weekday':
    case 'wday':
      return { display: 'SAT', numeric: 6, unit: '', label: 'WEEKDAY' }
    case 'week':
    case 'wk':
      return { display: '52', numeric: 52, unit: '', label: 'WEEK' }
    case 'yearday':
    case 'yday':
      return { display: '362', numeric: 362, unit: '', label: 'YEARDAY' }

    default:
      // 未知字段：返回占位符，方便在画布上察觉问题
      return { display: `(${key})`, unit: '', label: 'UNKNOWN' }
  }
}

export const COMPACT_TOKEN_SIMULATION_KEYS: Readonly<Record<string, string>> = {
  ai4: 'calories',
  'ai4.1': 'activeCalories',
  ai5: 'distance',
  ai6: 'floors',
  ai8: 'floorsDescended',
  ai11: 'sedentary',
  ai12: 'steps',
  ai14: 'respiration',
  ds1: 'alarms',
  ds2: 'notifications',
  'ds3.2': 'batteryDays',
  ds333: 'sleepScore',
  ds334: 'sleep',
  'w08.2': 'precipitationChanceToday',
  'w08.3': 'precipitationChanceNextHour',
  ds3: 'battery',
  ds8: 'altitude',
  ds9: 'hr',
  ds12: 'sensorTemperature',
  ds14: 'restingHeart',
  'wr.race5k': 'racePredictor5k',
  'wr.race10k': 'racePredictor10k',
  'wr.raceHalf': 'racePredictorHalfMarathon',
  'wr.raceFull': 'racePredictorMarathon',
  'wr.vo2Running': 'runningVo2Max',
  'wr.vo2Cycling': 'cyclingVo2Max',
  ds332: 'recoveryTime',
  ds330: 'bodyBattery',
  ds331: 'stress',
  w02: 'weatherDesc',
  w03: 'feelsLikeTemperature',
  w04: 'temperatureHigh',
  w05: 'temperatureLow',
  w06: 'location',
  w08: 'precipitationChanceCurrent',
  w09: 'humidity',
  w10: 'temperature',
  w11: 'windDeg',
  'w13': 'clouds',
  'w14': 'dewPoint',
  'w15': 'weatherPressure',
  'w16': 'uvIndex',
  'w17': 'visibility',
  'w11.1': 'windDirectionText',
  w12: 'windSpeed',
}

const stageCodes = new Set(['ds3.1', 'ds330.1', 'ds331.1', 'w08.1', 'w09.1', 'w10.1'])

export function hasSimulatedMetric(code: string): boolean {
  return Object.prototype.hasOwnProperty.call(COMPACT_TOKEN_SIMULATION_KEYS, code) || stageCodes.has(code) || code === 'ds3.3'
}

export function getSimulatedDataByTokenCode(code: string, language: AppLanguage = 'eng'): SimulatedData | undefined {
  const definition = DEFAULT_EXPRESSION_TOKEN_CATALOG.getByCode(code)
  if (!definition) return undefined
  if (code.endsWith('u')) {
    const baseCode = code.slice(0, -1)
    const base = getSimulatedDataByTokenCode(baseCode, language)
    return {
      display: base ? (base.unit || '') : String(definition.exampleValue || ''),
      numeric: null,
      unit: '',
      label: definition.label,
    }
  }
  if (definition.source === 'time' || code.startsWith('cn')) return undefined

  if (stageCodes.has(code) || code === 'ds3.3') {
    const value = code === 'ds3.3' ? getSimulatedDataByName('batteryDays').numeric
      : getSimulatedDataByTokenCode(code.split('.')[0], language)?.numeric
    const numeric = value == null ? null
      : code === 'ds3.3' ? Math.round(value * 86400)
      : code === 'w08.1' ? (value < 30 ? 0 : value < 70 ? 1 : 2)
      : code === 'w09.1' ? (value < 40 ? 0 : value <= 60 ? 1 : 2)
      : code === 'w10.1' ? (value < 10 ? 0 : value < 18 ? 1 : value <= 25 ? 2 : 3)
      : Math.min(3, Math.floor(value / 25))
    return { numeric, display: numeric == null ? '--' : String(numeric), unit: definition.unit, label: definition.label }
  }

  if (code === 'ds11') return { display: '1013', numeric: 101325, unit: 'hPa', label: 'BARO' }

  const simulationKey = COMPACT_TOKEN_SIMULATION_KEYS[code]
  if (simulationKey) {
    const data = getSimulatedDataByName(simulationKey, undefined, language)
    return data.unit && TOKEN_DISPLAY_UNIT_EXAMPLES[code]
      ? { ...data, unit: TOKEN_DISPLAY_UNIT_EXAMPLES[code] }
      : data
  }

  const value = definition.category === 'gps' ? gpsPreview(code) : definition.exampleValue
  return {
    display: value == null ? '' : String(value),
    numeric: typeof value === 'number' ? value : null,
    unit: definition.unit || '',
    label: definition.label,
  }
}

/**
 * 获取用于展示的字符串值
 *
 * 等价于 Monkey C 里的 getDataValueByName，只返回 display 部分
 */
export function getDataValueByName(name: string): string {
  return getSimulatedDataByName(name).display
}

export function resolveDataTextTemplate(template: string): string {
  return resolveTokenTemplate(template)
}

export type SimulatedBarChartSeries = {
  data: number[]
  goal: number
  pointCount: number
}

function normalizeChartKey(key: string): string {
  return String(key ?? '').trim()
}

function buildSeries(pointCount: number, maxValue: number, seed: number): number[] {
  const list: number[] = []
  const safeCount = Math.max(1, Math.floor(pointCount))
  const safeMax = Math.max(1, Number(maxValue) || 1)
  for (let i = 0; i < safeCount; i++) {
    const phase = (i / safeCount) * Math.PI * 2
    const base = (Math.sin(phase + seed) + 1) / 2
    const noise = (Math.random() - 0.5) * 0.25
    const v = clamp((base + noise) * safeMax, 0, safeMax * 1.35)
    list.push(v)
  }
  return list.slice(0, safeCount)
}

// Redraws, including manual edits while paused, must reuse the same history.
const chartFrame = new Map<string, SimulatedBarChartSeries>()

export function getSimulatedBarChartSeries(chartProperty: string): SimulatedBarChartSeries {
  const key = normalizeChartKey(chartProperty)
  let series = chartFrame.get(key)
  if (!series) {
    series = buildChartSeries(key)
    chartFrame.set(key, series)
  }
  return { ...series, data: [...series.data] }
}

function buildChartSeries(chartProperty: string): SimulatedBarChartSeries {
  const simState = previewState()
  const key = normalizeChartKey(chartProperty)

  if (key.startsWith(':CHART_TYPE_')) {
    const pointCount = 8
    if (key.includes('STEPS')) {
      const goal = 10000
      const data = buildSeries(pointCount, goal * 1.2, simState.steps / 1000)
      return { data, goal, pointCount }
    }
    if (key.includes('ACTIVE_MINUTES')) {
      const goal = 60
      const data = buildSeries(pointCount, goal * 1.2, simState.calories / 500)
      return { data, goal, pointCount }
    }
    if (key.includes('FLOORS')) {
      const goal = 20
      const data = buildSeries(pointCount, goal * 1.2, simState.floors / 5)
      return { data, goal, pointCount }
    }
    if (key.includes('CALORIES')) {
      const goal = 2500
      const data = buildSeries(pointCount, goal * 1.2, simState.calories / 500)
      return { data, goal, pointCount }
    }
    if (key.includes('DISTANCE')) {
      const goal = 10
      const data = buildSeries(pointCount, goal * 1.2, simState.distanceKm)
      return { data, goal, pointCount }
    }
    if (key.includes('PUSH')) {
      const goal = 10
      const data = buildSeries(pointCount, goal * 1.2, simState.distanceKm)
      return { data, goal, pointCount }
    }
    {
      const goal = 100
      const data = buildSeries(pointCount, goal * 1.2, Math.random() * 10)
      return { data, goal, pointCount }
    }
  }

  switch (key) {
    case 'steps': {
      const goal = 10000
      const pointCount = 24
      const data = buildSeries(pointCount, goal * 1.2, simState.steps / 1000)
      return { data, goal, pointCount }
    }
    case 'hr':
    case 'heart': {
      const goal = 150
      const pointCount = 60
      const data = buildSeries(pointCount, goal * 1.2, simState.hr / 10)
      return { data, goal, pointCount }
    }
    case 'battery': {
      const goal = 100
      const pointCount = 10
      const data = buildSeries(pointCount, goal * 1.2, simState.battery / 10)
      return { data, goal, pointCount }
    }
    case 'calories': {
      const goal = 2500
      const pointCount = 12
      const data = buildSeries(pointCount, goal * 1.2, simState.calories / 500)
      return { data, goal, pointCount }
    }
    case 'floors': {
      const goal = 20
      const pointCount = 10
      const data = buildSeries(pointCount, goal * 1.2, simState.floors / 5)
      return { data, goal, pointCount }
    }
    case 'distance': {
      const goal = 10
      const pointCount = 12
      const data = buildSeries(pointCount, goal * 1.2, simState.distanceKm)
      return { data, goal, pointCount }
    }
    default: {
      const goal = 100
      const pointCount = 24
      const data = buildSeries(pointCount, goal * 1.2, Math.random() * 10)
      return { data, goal, pointCount }
    }
  }
}
