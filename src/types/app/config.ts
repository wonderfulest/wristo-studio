import type { SecondTimeZoneConfig } from '@/utils/secondTimeZone'
import type { DataOptionsMap, PropertiesMap } from '@/types/properties'
import type { AnyElementConfig } from '@/types/elements'
import type { WatchfaceLocalizationConfig } from '@/types/localization'
import type { VisualThemesConfig } from '@/types/visualTheme'
import type { HorizontalLayoutGroupConfig } from '@/types/layoutGroup'

export interface RuntimeDesignConfig {
  watchfaceIcons?: import('@/types/watchfaceIcons').WatchfaceIconAsset[]
  studioResources?: import('@/engine/services/jsonProject').JsonProjectResources
  version: string
  properties: PropertiesMap
  dataOptions?: DataOptionsMap
  designId: string
  name: string
  secondTimeZone?: SecondTimeZoneConfig
  textCase: number
  bitmapMode: boolean
  dataNumberFormat?: number
  maxFieldLength?: number
  localization?: WatchfaceLocalizationConfig
  visualThemes?: VisualThemesConfig
  layoutGroups?: HorizontalLayoutGroupConfig[]
  customizationDisabled?: boolean
  onDeviceSettingsEnabled?: boolean
  connectIqSettingsExcludedDataTypeValues?: number[]
  elements: AnyElementConfig[]
  orderIds: string[]
  currentIconFontSlug?: string
  currentIconFontSize?: number
}
