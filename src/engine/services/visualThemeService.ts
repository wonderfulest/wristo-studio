import type { RuntimeDesignConfig } from '@/types/app/config'
import type { PropertiesMap } from '@/types/properties'
import { MAX_VISUAL_THEMES } from '@/types/visualTheme'
import type {
  ThemeMode,
  VisualTheme,
  VisualThemeAssetRef,
  VisualThemeAssetSlot,
  VisualThemesConfig,
} from '@/types/visualTheme'

const ASSET_SLOTS: VisualThemeAssetSlot[] = [
  'background',
  'hourHand',
  'minuteHand',
  'secondHand',
  'centerCap',
]

type ThemeAssetElement = Record<string, unknown>
const RGB565_COLOR_PATTERN = /^(?:#|0x)[0-9a-f]{6}$/i

export type ThemeOwner = 'visual' | 'dynamic'

export interface ThemeOwnerRequest {
  visualThemesEnabled: boolean
  dynamicRuleActive: boolean
  requestedOwner: ThemeOwner
}

export type ThemeOwnerDecision =
  | { allowed: true }
  | { allowed: false; messageKey: string }

export function isThemeRuleActive(rule: unknown): boolean {
  if (!rule || typeof rule !== 'object') return false
  // Legacy detail responses omitted active and only returned rules that were considered enabled.
  if (!Object.prototype.hasOwnProperty.call(rule, 'active')) return true
  const active = (rule as { active?: unknown }).active
  return active === 1 || active === true
}

export function canEnableThemeOwner(request: ThemeOwnerRequest): ThemeOwnerDecision {
  if (request.requestedOwner === 'visual' && request.dynamicRuleActive) {
    return { allowed: false, messageKey: 'visualTheme.dynamicRuleConflict' }
  }
  if (request.requestedOwner === 'dynamic' && request.visualThemesEnabled) {
    return { allowed: false, messageKey: 'elementSettings.visualThemeConflict' }
  }
  return { allowed: true }
}

const isPositiveInteger = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value > 0

export function normalizeThemeMode(mode: unknown): ThemeMode {
  return mode === 'theme' ? 'theme' : 'user'
}

function readAssetRef(element: unknown, slot: VisualThemeAssetSlot): VisualThemeAssetRef {
  const candidate = element as Record<string, unknown>
  const rawAssetId = slot === 'background'
    ? candidate.imageId ?? candidate.assetId
    : candidate.assetId
  const assetId = isPositiveInteger(rawAssetId) ? rawAssetId : null
  const imageUrl = typeof candidate.imageUrl === 'string' && candidate.imageUrl.trim()
    ? candidate.imageUrl
    : null
  const ref: VisualThemeAssetRef = { assetId, imageUrl }
  if (slot === 'centerCap' && isPositiveInteger(candidate.targetSize)) {
    ref.targetSize = candidate.targetSize
  }
  if (slot === 'centerCap') {
    for (const field of ['left', 'top'] as const) {
      if (typeof candidate[field] === 'number' && Number.isFinite(candidate[field])) {
        ref[field] = candidate[field] as number
      }
    }
  }
  return ref
}

function findBackgroundAsset(elements: ThemeAssetElement[]): VisualThemeAssetRef | undefined {
  const background = elements.find((element) => element.eleType === 'background')
  return background ? readAssetRef(background, 'background') : undefined
}

export function backfillVisualThemeBackground(
  config: VisualThemesConfig,
  elements: ThemeAssetElement[],
): VisualThemesConfig {
  const background = findBackgroundAsset(elements)
  if (!background) return config
  return {
    ...config,
    themes: config.themes.map((theme) => ({
      ...theme,
      assets: theme.assets.background === undefined
        ? { ...theme.assets, background: { ...background } }
        : theme.assets,
    })),
  }
}

const cloneAssetRef = (asset: VisualThemeAssetRef): VisualThemeAssetRef => ({
  assetId: asset.assetId,
  imageUrl: asset.imageUrl,
  ...(asset.left === undefined ? {} : { left: asset.left }),
  ...(asset.top === undefined ? {} : { top: asset.top }),
  ...(asset.targetSize === undefined ? {} : { targetSize: asset.targetSize }),
})

export function normalizeVisualThemesConfig(config: VisualThemesConfig): VisualThemesConfig {
  return {
    version: config.version,
    enabled: config.enabled,
    defaultThemeId: config.defaultThemeId,
    selectionMode: config.selectionMode,
    ...(config.defaultSwitchMode !== undefined ? { defaultSwitchMode: config.defaultSwitchMode } : {}),
    themes: config.themes.map((theme) => ({
      id: theme.id,
      name: theme.name,
      assets: Object.fromEntries(
        Object.entries(theme.assets ?? {}).map(([slot, asset]) => [
          slot,
          cloneAssetRef(asset),
        ]),
      ) as VisualTheme['assets'],
      colors: { ...(theme.colors ?? {}) },
      ...(theme.dynamicImages ? { dynamicImages: Object.fromEntries(
        Object.entries(theme.dynamicImages).map(([elementId, items]) => [elementId,
          Object.fromEntries(Object.entries(items).map(([itemId, asset]) => [itemId, cloneAssetRef(asset)])),
        ]),
      ) } : {}),
    })),
  }
}

export function createInitialVisualThemes(
  config: RuntimeDesignConfig,
  authoritativeElements: ThemeAssetElement[] = config.elements as unknown as ThemeAssetElement[],
): VisualThemesConfig {
  const assets: VisualTheme['assets'] = {}
  const background = findBackgroundAsset(authoritativeElements)
  if (background) assets.background = background

  for (const slot of ASSET_SLOTS.filter((candidate) => candidate !== 'background')) {
    const element = config.elements.find((candidate) => candidate.eleType === slot)
    if (element) assets[slot] = readAssetRef(element, slot)
  }

  return {
    version: 1,
    enabled: true,
    defaultThemeId: 'default',
    selectionMode: 'user',
    themes: [
      {
        id: 'default',
        name: 'Default',
        assets,
        colors: {},
      },
    ],
  }
}

function isRgb565Color(value: unknown): boolean {
  return typeof value === 'string' && RGB565_COLOR_PATTERN.test(value.trim())
}

export function validateVisualThemes(
  visualThemes: VisualThemesConfig | undefined,
  propertiesOrBaseElements: PropertiesMap | Array<Record<string, unknown>> = {},
  baseElements?: Array<Record<string, unknown>>,
  options: { allowEmbeddedBlobAssets?: boolean } = {},
): string[] {
  if (!visualThemes) return []

  const errors: string[] = []
  const themes = visualThemes.themes
  const properties = Array.isArray(propertiesOrBaseElements) ? {} : propertiesOrBaseElements
  const resolvedBaseElements = Array.isArray(propertiesOrBaseElements)
    ? propertiesOrBaseElements
    : baseElements ?? []
  const hasBaseContext = Array.isArray(propertiesOrBaseElements) || baseElements !== undefined

  if (visualThemes.version !== 1) {
    errors.push('Visual themes version must be 1.')
  }
  if (visualThemes.defaultSwitchMode !== undefined &&
      !['manual', 'daily', 'random'].includes(visualThemes.defaultSwitchMode)) {
    errors.push('Invalid visual theme switching mode.')
  }
  if (visualThemes.selectionMode !== 'user') {
    errors.push('Visual themes selectionMode must be "user".')
  }
  if (typeof visualThemes.enabled !== 'boolean') {
    errors.push('Visual themes enabled must be a boolean.')
  }

  if (themes.length < 1 || themes.length > MAX_VISUAL_THEMES) {
    errors.push(`Visual themes must contain between 1 and ${MAX_VISUAL_THEMES} themes.`)
  }

  const ids = themes.map((theme) => theme.id.trim())
  if (ids.some((id) => !id)) {
    errors.push('Theme IDs must be non-empty.')
  }
  if (new Set(ids.filter(Boolean)).size !== ids.filter(Boolean).length) {
    errors.push('Theme IDs must be unique.')
  }

  const names = themes.map((theme) => theme.name.trim())
  if (names.some((name) => !name || name.length > 24)) {
    errors.push('Theme names must be non-empty and at most 24 characters.')
  }
  const normalizedNames = names.filter(Boolean).map((name) => name.toLocaleLowerCase())
  if (new Set(normalizedNames).size !== normalizedNames.length) {
    errors.push('Theme names must be unique.')
  }

  if (!themes.some((theme) => theme.id === visualThemes.defaultThemeId)) {
    errors.push(`Default theme "${visualThemes.defaultThemeId}" does not exist.`)
  }

  for (const theme of themes) {
    const themeName = theme.name.trim() || theme.id.trim() || 'Unnamed'

    if (visualThemes.enabled && hasBaseContext) {
      for (const slot of ASSET_SLOTS) {
        if (
          slot !== 'background'
          &&
          theme.assets[slot]
          && !resolvedBaseElements.some((element) => element.eleType === slot)
        ) {
          errors.push(`Theme "${themeName}" cannot override ${slot} because the base element does not exist.`)
        }
      }
    }

    for (const slot of ASSET_SLOTS) {
      const asset = theme.assets[slot]
      if (asset?.assetId !== null && asset?.assetId !== undefined && !isPositiveInteger(asset.assetId)) {
        errors.push(`Theme "${themeName}" ${slot} assetId must be a positive integer.`)
      }
      if (
        asset?.imageUrl?.trim().toLocaleLowerCase().startsWith('blob:')
        && !isPositiveInteger(asset.assetId)
        && !options.allowEmbeddedBlobAssets
      ) {
        errors.push(`Theme "${themeName}" ${slot} requires a persistent assetId.`)
      }
      if (
        slot === 'centerCap'
        && asset?.targetSize !== undefined
        && !isPositiveInteger(asset.targetSize)
      ) {
        errors.push(`Theme "${themeName}" centerCap targetSize must be a positive integer.`)
      }
    }

    for (const [elementId, items] of Object.entries(theme.dynamicImages ?? {})) {
      const base = resolvedBaseElements.find(element => String(element.id) === elementId && element.eleType === 'dynamicImage')
      if (hasBaseContext && !base) errors.push(`Theme "${themeName}" dynamic image "${elementId}" does not exist.`)
      for (const [itemId, asset] of Object.entries(items)) {
        const label = `Theme "${themeName}" dynamic image "${elementId}" frame "${itemId}"`
        if (hasBaseContext && !(base?.items as Array<{ id: string }> | undefined)?.some(item => String(item.id) === itemId)) {
          errors.push(`${label} does not exist.`)
        }
        if (asset?.assetId != null && !isPositiveInteger(asset.assetId)) errors.push(`${label} assetId must be a positive integer.`)
        if (!isPositiveInteger(asset?.assetId) && !asset?.imageUrl?.trim()) errors.push(`${label} requires an image asset.`)
        if (asset?.imageUrl?.trim().toLowerCase().startsWith('blob:') && !isPositiveInteger(asset.assetId) && !options.allowEmbeddedBlobAssets) {
          errors.push(`${label} requires a persistent assetId.`)
        }
      }
    }

    for (const [propertyKey, color] of Object.entries(theme.colors ?? {})) {
      const property = properties[propertyKey]
      if (!property || property.type !== 'color') {
        errors.push(`Theme "${themeName}" color property "${propertyKey}" must exist and have type color.`)
      }
      if (!isRgb565Color(color)) {
        errors.push(`Theme "${themeName}" color "${propertyKey}" must be an RGB565-compatible color.`)
      }
    }
  }

  return errors
}

export function resolveThemeColor(
  propertyKey: string,
  theme: VisualTheme,
  properties: PropertiesMap,
): string | undefined {
  const property = properties[propertyKey]
  if (!property || property.type !== 'color') return undefined
  if (theme.colors?.[propertyKey] !== undefined) {
    return theme.colors[propertyKey]
  }
  return typeof property.value === 'string' ? property.value : undefined
}

// Match SuperAlpha.dailyThemeIndex. Use local calendar fields, never elapsed local hours.
export function visualThemeForDate(config: VisualThemesConfig, date: Date): string {
  const count = config.themes.length
  const mode = config.defaultSwitchMode
  if (!count || !Number.isFinite(date.getTime()) || !mode || mode === 'manual') return config.defaultThemeId
  const midnight = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())
  let day = (midnight - Date.UTC(2026, 0, 1)) / 86400000
  if (mode === 'random') {
    let seed = (day + 104729) % 65521
    seed = (seed * 25173 + 13849) % 65521
    day = ((seed ^ (seed >> 7)) * 16807) % 65521
  }
  return config.themes[((day % count) + count) % count].id
}
