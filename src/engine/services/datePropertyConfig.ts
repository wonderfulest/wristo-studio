import { DateFormatConstants as DateFormat, DateFormatOptions } from '@/config/elements/options/dateFormats'
import { getDateContentLanguage, isChineseDateFormatter } from '@/utils/dateFontCompatibility'
import { getCatalogDateFormatOptions } from '@/domain/dateFormatCatalog'
import type { DataTypeOption } from '@/types/dataCatalog'
import type { AppLanguage } from '@/types/localization'
import type { PropertiesMap, PropertyItem, PropertyOption } from '@/types/properties'

type DateElementRecord = Record<string, any>

export interface DatePropertyMigrationInput {
  properties?: PropertiesMap
  elements?: DateElementRecord[]
}

export interface ResolvedDatePropertyConfig {
  dateProperty?: string
  formatter: number
  formatterOptions: number[]
}

function numericValues(values: unknown): number[] {
  if (!Array.isArray(values)) return []
  const seen = new Set<number>()
  return values.reduce<number[]>((result, value) => {
    const numeric = Number(value)
    if (!Number.isInteger(numeric) || seen.has(numeric)) return result
    seen.add(numeric)
    result.push(numeric)
    return result
  }, [])
}

function propertyFormatterOptions(property: PropertyItem | undefined): number[] {
  return numericValues(property?.options?.map(option => option.value))
}

export function resolveDatePropertyConfig(
  element: DateElementRecord,
  properties: PropertiesMap,
): ResolvedDatePropertyConfig {
  const dateProperty = String(element.dateProperty ?? '').trim()
  const property = dateProperty && properties[dateProperty]?.type === 'date'
    ? properties[dateProperty]
    : undefined
  const fallbackFormatter = Number(element.formatter ?? 0)
  const propertyFormatter = Number(property?.value)
  const formatter = Number.isInteger(propertyFormatter) ? propertyFormatter : fallbackFormatter
  const propertyOptions = propertyFormatterOptions(property)
  const elementOptions = numericValues(element.formatterOptions)
  const formatterOptions = propertyOptions.length > 0 ? propertyOptions : elementOptions

  return {
    ...(property ? { dateProperty } : {}),
    formatter,
    formatterOptions: formatterOptions.includes(formatter)
      ? formatterOptions
      : [formatter, ...formatterOptions],
  }
}

function createDateOptions(values: number[], appLanguage: AppLanguage, catalog: readonly DataTypeOption[]): PropertyOption[] {
  const dateOptions = getCatalogDateFormatOptions(catalog, appLanguage)
  return values.map((value) => {
    const option = dateOptions.find(candidate => candidate.value === value)
    return {
      label: option?.label || String(value),
      labelCn: option?.zhsLabel || option?.label || String(value),
      value,
    }
  }).map(option => appLanguage === 'zhs'
    ? { ...option, label: option.labelCn || option.label }
    : option)
}

function nextDatePropertyKey(properties: PropertiesMap, start: number): string {
  let index = start
  while (properties[`date_${index}`]) index += 1
  return `date_${index}`
}

export function migrateLegacyDateProperties(
  input: DatePropertyMigrationInput,
  appLanguage: AppLanguage,
  catalog: readonly DataTypeOption[] = [],
): { properties: PropertiesMap; elements: DateElementRecord[] } {
  const properties: PropertiesMap = { ...(input.properties || {}) }
  let nextIndex = 1
  const elements = (input.elements || []).map((element) => {
    if (String(element.eleType ?? element.type ?? '') !== 'date') return element

    const existingKey = String(element.dateProperty ?? '').trim()
    if (existingKey && properties[existingKey]?.type === 'date') {
      return { ...element, ...resolveDatePropertyConfig(element, properties) }
    }

    const formatter = Number(element.formatter ?? 0)
    const formatterOptions = numericValues(element.formatterOptions)
    const values = formatterOptions.includes(formatter)
      ? formatterOptions
      : [formatter, ...formatterOptions]
    const key = nextDatePropertyKey(properties, nextIndex)
    nextIndex = Number(key.slice('date_'.length)) + 1
    const sequence = nextIndex - 1
    properties[key] = {
      type: 'date',
      title: `Date ${sequence}`,
      value: formatter,
      options: createDateOptions(values, appLanguage, catalog),
    }
    return {
      ...element,
      dateProperty: key,
      formatter,
      formatterOptions: values,
    }
  })

  if (appLanguage !== 'eng') return { properties, elements }

  // Older cross-language copies changed localization but retained Chinese presets.
  // Convert the shared property first so active and ambient elements stay in sync.
  for (const [key, property] of Object.entries(properties)) {
    if (property.type !== 'date') continue
    const values = [Number(property.value), ...propertyFormatterOptions(property)]
    if (!values.some(isChineseDateFormatter)) continue
    const value = englishDateFormatter(Number(property.value))
    const options = numericValues(values.map(englishDateFormatter)).map(formatter => {
      const existing = property.options?.find(option => Number(option.value) === formatter)
      return existing || {
        value: formatter,
        label: DateFormatOptions.find(option => option.value === formatter)?.label || String(formatter),
      }
    })
    properties[key] = { ...property, value, options }
  }
  return {
    properties,
    elements: elements.map(element => {
      if (element.eleType !== 'date' || element.dateFormatMode === 'custom') return element
      const previousFormatter = Number(element.formatter)
      const resolved = resolveDatePropertyConfig(element, properties)
      const formatter = englishDateFormatter(resolved.formatter)
      return {
        ...element,
        ...resolved,
        formatter,
        formatterOptions: numericValues(resolved.formatterOptions.map(englishDateFormatter)),
        ...(isChineseDateFormatter(previousFormatter) && getDateContentLanguage(formatter) === 'en'
          ? { fontFamily: 'roboto-condensed-regular' }
          : {}),
      }
    }),
  }
}

function englishDateFormatter(formatter: number): number {
  if (!isChineseDateFormatter(formatter)) return formatter
  if (formatter === DateFormat.CHINESE_WEEKDAY_SHORT) return DateFormat.DDD
  if (formatter === DateFormat.CHINESE_WEEKDAY_LONG) return DateFormat.WEEKDAY_LONG
  if ([DateFormat.SOLAR_YEAR_LABEL, DateFormat.LUNAR_YEAR].includes(formatter)) return DateFormat.YEAR
  if ([DateFormat.SOLAR_MONTH_LABEL, DateFormat.SOLAR_MONTH_ZH, DateFormat.LUNAR_MONTH, DateFormat.LUNAR_MONTH_PREFIX].includes(formatter)) return DateFormat.MMMM
  if ([DateFormat.SOLAR_DAY_LABEL, DateFormat.SOLAR_DAY_ZH, DateFormat.LUNAR_DAY].includes(formatter)) return DateFormat.DD
  return DateFormat.MM_DD_SLASH
}
