import type { SecondTimeZoneConfig } from '@/utils/secondTimeZone'
import type { UserBase } from './user'
import type { Image, ImageBase } from './image'
import type { Product } from './product'
import { Category } from './category'
import type { DesignOriginalType, DesignSourcePlatform } from '@/domain/designSource'

/**
 * 创建设计的请求参数
 */
export interface CreateDesignParams {
  publiclyVisible?: boolean
  allowRemix?: boolean
  name: string
  description: string
  originalType: DesignOriginalType
  sourcePlatform?: DesignSourcePlatform
  sourceId?: string
}

/**
 * 创建复制的请求参数 
 */
export interface CreateCopyDesignParams {
  publiclyVisible?: boolean
  allowRemix?: boolean
  uid: string
}

/**
 * 更新设计的请求参数
 */
export interface UpdateDesignParamsV2 {
  expectedVersion?: number
  uid: string
  name?: string
  description?: string
  originalType?: DesignOriginalType
  sourcePlatform?: DesignSourcePlatform
  sourceId?: string
  coverImage?: ImageBase
  backgroundImage?: ImageBase
  configJson?: any
  designStatus?: DesignStatus
  userId?: number
  payment?: ProductPaymentUpdateParams
  tagIds?: number[]
  categoryIds?: number[]
  bundleIds?: number[]
}

/**
 * 提交设计的请求参数
 */
export interface DesignSubmitDTO {
  expectedPaymentVersion?: number
  expectedVersion?: number
  targetDeviceIds?: string[]
  designUid: string
  paymentMethod?: string
  originalType: DesignOriginalType
  sourcePlatform?: DesignSourcePlatform
  sourceId?: string
  name?: string
  description?: string
  kpayId?: string
  price?: number
  trialLasts?: number
  tagIds?: number[]
  categoryIds?: number[]
  bundleIds?: number[]
}

export interface FetchDesignReviewPageParams {
  pageNum: number
  pageSize: number
  userId?: number
  orderBy?: string
  designStatus?: string
  designUid?: string
  name?: string
  populate?: string
}

export interface Design {
  id: number
  designUid: string
  copiedFromDesignUid?: string | null
  name: string
  description: string
  originalType: DesignOriginalType
  sourcePlatform?: DesignSourcePlatform | null
  sourceId?: string | null
  configJson: DesignConfig | null
  assetBundleUrl?: string | null
  assetBundleHash?: string | null
  assetBundleSize?: number | null
  assetBundleVersion?: number | null
  assetBundleUpdatedAt?: string | null
  designStatus: DesignStatus
  reviewComment?: string | null
  isActive: number
  isDeleted: number
  createdAt: number
  updatedAt: number
  version: number
  user: UserBase
  cover?: Image | null
  background?: Image | null
  backgroundImage?: Image | null
  product: Product
  categories?: Category[] | null
}

export type DesignStatus =
  | 'draft'
  | 'submitted'
  | 'approved'
  | 'rejected'

export type LaunchStatus = 'launched' | 'not_launched' | 'update_available' | 'awaiting_launch'

// 设计相关类型定义
export interface DesignElement {
  x: number
  y: number
  id: string
  font: string
  size: number
  type: string
  color: string
  timeId: number
  originX: string
  originY: string
  formatter: number
  [key: string]: any // 允许其他扩展属性
}

export interface DesignConfig {
  name: string
  version: string
  designId: string
  elements: DesignElement[]
  orderIds: string[]
  secondTimeZone?: SecondTimeZoneConfig
  textCase: number
  bitmapMode?: boolean
  dataNumberFormat?: number
  maxFieldLength?: number
  customizationDisabled?: boolean
  onDeviceSettingsEnabled?: boolean
  connectIqSettingsExcludedDataTypeValues?: number[]
  properties: Record<string, any>
  dataOptions?: Record<string, any>
  currentIconFontSlug: string // 当前图标字体(适用于icon、indicator元素)
  currentIconFontSize: number // 当前图标字体大小(适用于icon、indicator元素)
  [key: string]: any // 允许其他扩展属性
}

export interface Payment {
  id: number
  designUid: string
  paymentMethod: string
  kpayId: string
  price: number
  trialLasts: number
}

export interface ProductPaymentUpdateParams {
  productId?: number
  paymentMethod: 'free' | 'wpay' | string
  price: number
  trialLasts: number
}

export interface DesignPageParams {
  publishedFrom?: string
  publishedBefore?: string
  iqPackagingFailed?: boolean
  dynamicImageKind?: 'all' | 'weekday' | 'weather'
  packagedVersion?: string
  packagedVersionOperator?: 'lt' | 'lte' | 'eq' | 'gte' | 'gt'
  summaryOnly?: boolean
  pageNum: number
  pageSize: number
  orderBy?: string
  populate?: string
  userId?: number
  status?: string
  designStatus?: DesignStatus
  paymentMethod?: 'free' | 'wpay' | 'garmin'
  launchStatus?: LaunchStatus
  name?: string
  appId?: number
  creatorUserId?: number
  scope?: 'mine' | 'all'
  device?: string
} 

export interface DesignDetailParams {
  populate?: string
  device?: string
}

/** The fixed /dsn/design/cards response; full editor fields are loaded by UID. */
export interface DesignListItem {
  installUnlocked?: boolean
  canInstall?: boolean
  id: number
  designUid: string
  name: string
  designStatus: DesignStatus
  reviewComment?: string | null
  createdAt: number
  updatedAt: number
  user?: Pick<UserBase, 'id' | 'username'>
  cover?: { url: string } | null
  product?: {
    id: number
    appId: number
    name?: string
    download?: number
    purchase?: number
    score?: number
    storeWeight?: number | null
    latestPublishedAt?: number | string | null
    status?: number
    lastGoLive?: number | string | null
    payment?: { paymentMethod: string; paymentMethodDesc?: string }
    release?: { id: number; packageUrl: string; releaseVersion?: string; updatedAt: number }
    prgRelease?: {
      id: number
      deviceId: string
      prgUrl: string
      releaseVersion?: string
      updatedAt: number
      completedAt?: string | number | null
      canRebuild?: boolean
      rebuildAvailableAt?: string | number | null
    }
    packagingLog?: DesignListTask
    prgPackagingLog?: DesignListTask
  }
}

export interface DesignListTask {
  timeEstimate?: { durationMs: number | null; waitMs: number | null; calculatedAt: number } | null
  processingStartedAt?: string | number | null
  processingFinishedAt?: string | number | null
  id: number
  packagingStatus: string
  deviceId?: string
  createdAt: number
  rank?: number | null
  hasBuildLog?: boolean
  /** Existing detail responses are also rendered by DesignCard. */
  lastBuildLogPath?: string | null
}
