import instance from '@/config/axios'
import { ApiResponse } from '@/types/api/api'
import type { 
  Product, 
  GoToLiveDto, 
  ProductUpdateDto,
  CreateProductDto,
} from '@/types/product'
import type { Bundle } from '@/types/api/bundle'
import type { Product as ProductVo, GenerateDescriptionDto } from '@/types/api/product'

export interface PointsRedemptionConfig {
  enabled: boolean
  points: number | null
  effectivePoints: number
  itemId: number | null
}

export interface DescriptionGenerationJob {
  id: string
  productId: number
  status: 'running' | 'succeeded' | 'failed'
  result: { descriptions: Record<string, string>; failedLanguages: string[] } | null
}

export interface BannerGenerationJob {
  id: string
  productId: number
  status: 'running' | 'succeeded' | 'failed' | 'skipped'
  imageUrl: string | null
}

/**
 * 产品相关API接口
 */
export const productsApi = {
  getPointsRedemption(appId: number): Promise<ApiResponse<PointsRedemptionConfig>> {
    return instance.get(`/dsn/products/${appId}/points-redemption`)
  },
  unpublish(appId: number): Promise<ApiResponse<boolean>> {
    return instance.post(`/admin/products/${appId}/unpublish`)
  },
  regenerateAppUuid(appId: number): Promise<ApiResponse<string>> {
    return instance.post(`/admin/products/${appId}/regenerate-uuid`)
  },
  updateAppUuid(designId: string, uuid: string): Promise<ApiResponse<boolean>> {
    return instance.post(`/admin/products/${encodeURIComponent(designId)}/uploadGarminAppUuid/${encodeURIComponent(uuid)}`)
  },
  generateBanner(data: { productId: number; deviceId: string; customPrompt?: string; expectedCreditCost: number }): Promise<ApiResponse<BannerGenerationJob>> {
    return instance.post('/dsn/products/generate-banner', data)
  },
  getLatestBannerGeneration(productId: number): Promise<ApiResponse<BannerGenerationJob | null>> {
    return instance.get(`/dsn/products/${productId}/banner-generation`)
  },
  getBannerGeneration(productId: number, jobId: string): Promise<ApiResponse<BannerGenerationJob>> {
    return instance.get(`/dsn/products/${productId}/banner-generation/${encodeURIComponent(jobId)}`)
  },
  /**
   * 根据设计ID获取或创建产品
   * @param data 产品创建数据
   * @returns 产品信息
   */
  getOrCreateByDesignId(data: CreateProductDto): Promise<Product> {
    return instance.post('/dsn/products/getOrCreateByDesignId', data)
  },

  /**
   * 根据设计ID更新产品信息
   * @param data 产品更新数据
   * @returns 更新后的产品信息
   */
  updateByDesignId(data: ProductUpdateDto): Promise<Product> {
    return instance.post('/dsn/products/updateByDesignId', data)
  },

  /**
   * Publish 接口
   * @param data 产品发布数据
   * @returns 是否成功
   */
  saveDetails(data: GoToLiveDto): Promise<boolean> {
    return instance.post('/dsn/products/saveDetails', data)
  },

  publish(data: GoToLiveDto): Promise<boolean> {
    return instance.post('/dsn/products/publish', data, { suppressBusinessErrorCodes: [40921] })
  },

  goLive(data: GoToLiveDto): Promise<boolean> {
    return productsApi.publish(data)
  },

  /**
   * 获取 bundles
   * @returns bundles
   */
  getBundles(): Promise<ApiResponse<Bundle[]>> {
    return instance.get('/dsn/bundles/all')
  },

  /**
   * 获取待发布产品列表
   */
  getGoLivePendingList(): Promise<ApiResponse<ProductVo[]>> {
    return instance.get('/dsn/products/publish/pending-list?populate=release')
  },

  /**
   * Generate product description from template
   */
  explainDescription(data: { productId: number; english: string }): Promise<ApiResponse<string>> {
    return instance.post('/dsn/products/explain-description', data, { timeout: 160000 })
  },

  generateDescription(data: GenerateDescriptionDto): Promise<ApiResponse<string>> {
    return instance.post('/dsn/products/generate-description', data, { timeout: 65000 })
  },

  generateDescriptions(data: { productId: number; languages: string[]; paymentMethod: GenerateDescriptionDto['paymentMethod']; expectedCreditCost: number }): Promise<ApiResponse<DescriptionGenerationJob>> {
    return instance.post('/dsn/products/generate-descriptions', data)
  },

  getDescriptionGeneration(productId: number, jobId: string): Promise<ApiResponse<DescriptionGenerationJob>> {
    return instance.get(`/dsn/products/${productId}/description-generation/${encodeURIComponent(jobId)}`)
  },

  updateWechatAccess(appId: number, wechatAccess: boolean): Promise<ApiResponse<ProductVo>> {
    return instance.post(`/admin/products/update/${appId}`, { wechatAccess })
  },

  updateStoreWeight(appId: number, storeWeight: number): Promise<ApiResponse<ProductVo>> {
    return instance.post(`/admin/products/store-display/${appId}`, { storeWeight })
  },

  transferMerchantOwner(appId: number, newUserId: number): Promise<ApiResponse<boolean>> {
    return instance.post(`/dsn/merchant-transfers/${appId}/${newUserId}`)
  },

  transferOwner(appId: number, newUserId: number): Promise<ApiResponse<boolean>> {
    return instance.post(`/admin/products/transfer-owner/${appId}/${newUserId}`)
  }
}

export default productsApi 
