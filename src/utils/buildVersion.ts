/** Recommend rebuilding only for major or minor upgrades of stable versions. */
export function isOlderBuildVersion(current?: string | null, latest?: string | null): boolean {
  const parse = (value?: string | null) => {
    const normalized = value?.trim().replace(/^v/, '')
    return normalized && /^\d+\.\d+\.\d+$/.test(normalized) ? normalized.split('.').map(Number) : null
  }
  const a = parse(current), b = parse(latest)
  if (!a || !b) return false
  return b[0] > a[0] || (b[0] === a[0] && b[1] > a[1])
}
