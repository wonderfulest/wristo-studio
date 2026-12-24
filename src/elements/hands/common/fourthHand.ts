import { secondTimeZoneTime, type SecondTimeZoneConfig } from '@/utils/secondTimeZone'

export function fourthAngle(mode: number, now: Date, zone?: Partial<SecondTimeZoneConfig>, percent?: number | null) {
  if (mode === 0) {
    const [hour, minute] = secondTimeZoneTime({ ...zone, format: 1 }, now, false).split(':').map(Number)
    return hour * 15 + minute / 4
  }
  if (mode === 1) return now.getHours() * 15 + now.getMinutes() / 4
  if ((mode === 2 || mode === 3) && percent != null && Number.isFinite(percent)) {
    return 210 + 3 * Math.max(0, Math.min(100, percent))
  }
  if (mode === 5) return (now.getDate() - 1) * 360 / 31
  if (mode === 6) return ((now.getDay() + 6) % 7) * 360 / 7
  return null
}
