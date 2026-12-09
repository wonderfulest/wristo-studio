import type { ApiResponse } from './api'

export interface ProductTag {
  nameZh?: string | null
  displayEnabled?: boolean
  categoryId?: number | null
  id: number
  name: string
  slug: string
  tagGroup: string
  sort: number
  status: number
  description?: string | null
  appCount?: number | null
  createdAt?: string | null
  updatedAt?: string | null
}

export interface ProductTagPageData {
  pageNum: number
  pageSize: number
  total: number
  pages: number
  list: ProductTag[]
  meta?: Record<string, unknown>
}

export type ProductTagPageResponse = ApiResponse<ProductTagPageData>

export interface ProductTagGeneration {
  status: 'ready' | 'existing' | 'processing' | 'completed' | 'failed' | 'unavailable'
  canGenerate: boolean
  tags: ProductTag[]
}
