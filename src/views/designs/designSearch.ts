export const normalizePositiveAppId = (value: string): number | undefined => {
  const normalized = value.trim()
  if (!/^\d+$/.test(normalized)) return undefined

  const appId = Number(normalized)
  return Number.isSafeInteger(appId) && appId > 0 ? appId : undefined
}

export const versionOperators = [
  { value: 'lt', label: '<' },
  { value: 'lte', label: '≤' },
  { value: 'eq', label: '=' },
  { value: 'gte', label: '≥' },
  { value: 'gt', label: '>' },
] as const
export type VersionOperator = typeof versionOperators[number]['value']
export const isPackagedVersion = (value: string): boolean => /^\d{1,9}\.\d{1,9}\.\d{1,9}$/.test(value.trim())

export const normalizePublishedDateRange = (value: unknown): [string, string] | null => {
  if (!Array.isArray(value) || value.length !== 2) return null
  const valid = value.every(date => {
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false
    const parsed = new Date(`${date}T00:00:00Z`)
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date
  })
  return valid && value[0] <= value[1] ? [value[0], value[1]] : null
}

// Convert local calendar days to UTC instants, using an exclusive next-day boundary.
export const publishedDateParams = (value: unknown): { publishedFrom?: string; publishedBefore?: string } => {
  const range = normalizePublishedDateRange(value)
  if (!range) return {}
  const start = new Date(`${range[0]}T00:00:00`)
  const end = new Date(`${range[1]}T00:00:00`)
  end.setDate(end.getDate() + 1)
  return { publishedFrom: start.toISOString(), publishedBefore: end.toISOString() }
}
