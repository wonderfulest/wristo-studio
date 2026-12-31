export type ThemeMode = 'theme' | 'user'

export const MAX_VISUAL_THEMES = 30

export type VisualThemeSelectionMode = 'user'

export type VisualThemeAssetSlot =
  | 'background'
  | 'hourHand'
  | 'minuteHand'
  | 'secondHand'
  | 'fourthHand'
  | 'centerCap'

export interface VisualThemeAssetRef {
  assetId: number | null
  imageUrl: string | null
  targetSize?: number
  left?: number
  top?: number
}

export interface VisualTheme {
  id: string
  name: string
  assets: Partial<Record<VisualThemeAssetSlot, VisualThemeAssetRef>>
  /** Frame asset overrides keyed by base dynamicImage element ID, then item ID. */
  dynamicImages?: Record<string, Record<string, VisualThemeAssetRef>>
  colors?: Record<string, string>
}

export interface VisualThemesConfig {
  version: 1
  enabled: boolean
  defaultThemeId: string
  selectionMode: VisualThemeSelectionMode
  defaultSwitchMode?: 'manual' | 'daily' | 'random'
  themes: VisualTheme[]
}
