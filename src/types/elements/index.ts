export type { ImageSequenceElementConfig, ImageSequenceItem, ImageSequencePlayback } from './imageSequence'
import type { ImageSequenceElementConfig as _ImageSequence } from './imageSequence'
/**
 * 元素配置类型聚合入口 - 按元素类型拆分后在此统一导出
 */

export type { ComplicationElementConfig } from './complication'
import type { ComplicationElementConfig as _Complication } from './complication'

// base & common
export type { BaseElementConfig } from './base'
export type { TextElementConfig } from './text'
export type { ShapeElementConfig, CircleElementConfig, RectangleElementConfig, PolygonElementConfig, TriangleElementConfig, LineElementConfig } from './shape'
export type { GridLinesElementConfig } from './gridLines'
export type { RotationCenter, HandElementConfig } from './hand'
export type {
  RotatingHandElementConfig,
  RotatingHandOutOfRangeBehavior,
  RotatingHandProgressMode,
  RotatingHandDialMode,
} from './rotatingHand'

export type { WorldMapElementConfig } from './worldMap'
import type { WorldMapElementConfig as _WorldMap } from './worldMap'

// time & date
export type { TimeElementConfig, DateElementConfig } from './time'

// data-related
export type { IconElementConfig, LabelElementConfig, DataElementConfig, UnitElementConfig, ZoneMetricElementConfig } from './data'
// indicators
export type { IndicatorElementConfig } from './indicator'

// common
export type { ImageElementConfig } from './image'
export type { DynamicImageElementConfig, DynamicImageAsset, DynamicImageItem } from './dynamicImage'

// decoration
export type { BackgroundElementConfig } from './background'

// goal related
export type { GoalElementConfig, GoalBarElementConfig, GoalArcElementConfig } from './goal'

// status related
export type { MoveBarElementConfig } from './status'
export type { BatteryElementConfig } from './battery'

// charts are defined separately in charts.ts; keep legacy union compatibility via AnyElementConfig
export type { BarChartElementConfig, LineChartElementConfig } from './charts'

// tick/dials
export type { TickElementConfig } from './tick'
export type { ArcSunEventsElementConfig, CurveSunEventsElementConfig, LineSunEventsElementConfig } from './sunEvents'

// 联合类型 - 所有可能的元素配置
import type { BaseElementConfig as _Base } from './base'
import type { TextElementConfig as _Text } from './text'
import type { TimeElementConfig as _Time, DateElementConfig as _Date } from './time'
import type { IconElementConfig as _Icon, LabelElementConfig as _Label, DataElementConfig as _DataText, UnitElementConfig as _Unit, ZoneMetricElementConfig as _ZoneMetric, MoonElementConfig as _Moon, WeatherElementConfig as _Weather, WindDirectionElementConfig as _WindDirection } from './data'
import type { IndicatorElementConfig as _Indicator } from './indicator'
import type { ShapeElementConfig as _Shape, CircleElementConfig as _Circle, RectangleElementConfig as _Rectangle, PolygonElementConfig as _Polygon, TriangleElementConfig as _Triangle, LineElementConfig as _Line } from './shape'
import type { GridLinesElementConfig as _GridLines } from './gridLines'
import type { GoalElementConfig as _Goal, GoalBarElementConfig as _GoalBar, GoalArcElementConfig as _GoalArc } from './goal'
import type { BarChartElementConfig as _BarChart, LineChartElementConfig as _LineChart } from './charts'
import type { MoveBarElementConfig as _MoveBar } from './status'
import type { BatteryElementConfig as _Battery } from './battery'
import type { HandElementConfig as _Hand } from './hand'
import type { RotatingHandElementConfig as _RotatingHand } from './rotatingHand'
import type { TickElementConfig as _Tick } from './tick'
import type { ImageElementConfig as _Image } from './image'
import type { DynamicImageElementConfig as _DynamicImage } from './dynamicImage'
import type { BackgroundElementConfig as _Background } from './background'
import type { ArcSunEventsElementConfig as _ArcSunEvents, CurveSunEventsElementConfig as _CurveSunEvents, LineSunEventsElementConfig as _LineSunEvents } from './sunEvents'

export type AnyElementConfig =
  | _Complication
  | _WorldMap
  | _Time
  | _Date
  | _Icon
  | _Label
  | _DataText
  | _Unit
  | _ZoneMetric
  | _Moon
  | _Weather
  | _WindDirection
  | _Background
  | _Image
  | _ImageSequence
  | _DynamicImage
  | _Indicator
  | _Hand
  | _RotatingHand
  | _Shape
  | _Goal
  | _Base
  | _Text
  | _Battery
  | _MoveBar
  | _Tick
  | _GoalBar
  | _GoalArc
  | _BarChart
  | _LineChart
  | _Polygon
  | _Triangle
  | _GridLines
  | _ArcSunEvents
  | _CurveSunEvents
  | _LineSunEvents

// 类型映射 - 根据元素类型获取对应的配置类型
export interface ElementConfigMap {
  'complication': _Complication
  'worldMap': _WorldMap
  'time': _Time
  'date': _Date
  'text': _Text
  'scrollableText': _Text
  'angledText': _Text
  'radialText': _Text
  'icon': _Icon
  'label': _Label
  'data': _DataText
  'unit': _Unit
  'zoneMetric': _ZoneMetric
  'moon': _Moon
  'weather': _Weather
  'windDirection': _WindDirection
  'background': _Background
  'image': _Image
  'imageSequence': _ImageSequence
  'dynamicImage': _DynamicImage
  'indicator': _Indicator
  'bluetooth': _Indicator
  'alarms': _Indicator
  'disturb': _Indicator
  'notification': _Indicator
  'shape': _Shape
  'circle': _Circle
  'rectangle': _Rectangle
  'polygon': _Polygon
  'triangle': _Triangle
  'line': _Line
  'gridLines': _GridLines
  'hourHand': _Hand
  'fourthHand': _Hand
  'minuteHand': _Hand
  'secondHand': _Hand
  'rotatingHand': _RotatingHand
  'romans': _Tick
  'tick12': _Tick
  'tick60': _Tick
  'centerCap': _Tick
  'goal': _Goal
  'goalBar': _GoalBar
  'goalArc': _GoalArc
  'barChart': _BarChart
  'lineChart': _LineChart
  'battery': _Battery
  'moveBar': _MoveBar
  'arcSunEvents': _ArcSunEvents
  'curveSunEvents': _CurveSunEvents
  'lineSunEvents': _LineSunEvents
  [key: string]: _Base
}

// 根据元素类型获取配置类型的工具类型
export type ConfigForType<T extends string> = T extends keyof ElementConfigMap
  ? ElementConfigMap[T]
  : _Base
