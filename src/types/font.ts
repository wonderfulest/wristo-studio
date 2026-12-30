import type { BitmapFontRecipe } from '@/features/bitmap-font-maker/contracts'
import type { SvgIconBitmapFontRecipe } from '@/features/bitmap-font-maker/svgIconPackageBuilder'

// 提交表单字段（后端 @ModelAttribute DTO）
export interface UploadFontMeta {
  type: string // 后端为枚举，这里用字符串，示例：'text_font'
}

// 文件信息
export interface FileVO {
  id: number
  name: string
  url: string
  previewUrl: string
  provider: string
}

// 字体 VO
export type FontScope = 'embedded' | 'public'

export interface DesignFontVO {
  fontScope?: FontScope
  id: number
  fullName: string
  postscriptName: string
  slug: string
  family: string
  subfamily: string
  language: string
  userId?: number
  type: string
  weight: string
  versionName: string
  glyphCount: number
  isMonospace: number
  italic: number
  weightClass: number
  widthClass: number
  styleTags?: string
  searchKeywords?: string
  copyright: string
  isSystem: number
  status: string
  ttf: number
  ttfFile: FileVO
  favoriteWeight?: number | null
  bitmapRecipe?: BitmapFontRecipe | SvgIconBitmapFontRecipe | string | null
  version?: number | null
  bitmapPreviewSize?: number | null
  bitmapPreviewAtlasUrl?: string | null
  bitmapPreviewDescriptorUrl?: string | null
  bitmapCanvasPreviewSize?: number | null
  bitmapCanvasPreviewAtlasUrl?: string | null
  bitmapCanvasPreviewDescriptorUrl?: string | null
}

export interface IconFontBuildStatusVO {
  taskId?: string
  glyphCode?: string
  status: 'idle' | 'pending' | 'running' | 'success' | 'failed' | 'unknown' | string
  error?: string | null
  createdAt?: string | null
  startedAt?: string | null
  updatedAt?: string | null
  font?: DesignFontVO | null
}

// 字体分页查询 DTO
export interface DesignFontPageQueryDTO {
  pageNum: number
  pageSize: number
  name?: string
}

// 新的字体搜索 DTO（支持多条件 + 分页）
export interface DesignFontSearchDTO {
  pageNum: number
  pageSize: number
  orderBy?: string
  name?: string
  type?: string
  types?: string[]
  isSystem?: number // 0/1
  isMonospace?: number // 0/1
  italic?: number // 0/1
  weight?: number
  weightClass?: number
  minWeightClass?: number
  maxWeightClass?: number
  widthClass?: number
  minWidthClass?: number
  maxWidthClass?: number
  styleTags?: string[]
  usageTags?: string[]
  languages?: string[]
  includeAllUsers?: boolean
}
