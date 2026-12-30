import instance from '@/config/axios'
import type { ApiResponse } from '@/types/api/api'
import type { ModularDesign } from './modularDesign'
import type { TemplateID } from './appleTemplates'
export interface AppleDesignSummary {
  uid: string
  name: string
  template: TemplateID
  coverUrl: string | null
  version: number
  updatedAt: string
}
export interface AppleDesignDetail {
  uid: string
  version: number
  config: ModularDesign
}
export interface AppleDesignPage {
  records: AppleDesignSummary[]
  total: number
  page: number
  size: number
}
const path = '/dsn/apple-watch/designs'
async function data<T>(request: Promise<ApiResponse<T>>, conflict = '云端设计已更新或删除，请重新打开；也可另存副本保留当前修改。'): Promise<T> {
  try {
    const result = await request
    if (result.code !== 0 || result.data == null) throw new Error(result.msg || '云端请求失败')
    return result.data
  } catch (error: any) {
    if (error?.response?.status === 409) throw new Error(conflict)
    throw new Error(error?.response?.data?.msg || error?.msg || error?.message || '云端请求失败，请重试')
  }
}
export interface ReviewProgress {
  uid: string
  version: number
  status: 'draft' | 'pending' | 'testing' | 'approved' | 'rejected' | 'online' | 'offline'
  reason?: string
  submissionId?: string
  productId?: string
  liveVersion?: number
  reviewHash?: string
  offerId?: number
  catalogVisible?: boolean
  accessType?: 'FREE' | 'PREMIUM'
}
const reviews = '/iwatch/account/submissions'
export const appleDesignApi = {
  progress: () => data<ReviewProgress[]>(instance.get(reviews)),
  submitReview: (uid: string, version: number, displayName: string) =>
    data<boolean>(instance.post(reviews, { uid, version, displayName })),
  withdraw: (id: string) => data<boolean>(instance.post(reviews + '/' + encodeURIComponent(id) + '/withdraw'), '审核状态已变更，请刷新'),
  publish: (uid: string, version: number, productId: string, reviewHash: string) =>
    data<{ offerId: number; catalogVisible: boolean }>(
      instance.post(reviews + '/publish', { uid, version, productId, reviewHash }, { timeout: 120000 }),
      '设计或审核已变更，请核对最新状态后再发布。'
    ),
  list: (page = 1, name = '') => data<AppleDesignPage>(instance.get(path, { params: { page, size: 20, name } })),
  get: (uid: string) => data<AppleDesignDetail>(instance.get(`${path}/${encodeURIComponent(uid)}`)),
  save: (config: ModularDesign, expectedVersion: number, cover?: string) =>
    data<{ uid: string; version: number; packageSync?: boolean }>(instance.put(`${path}/${encodeURIComponent(config.id)}`, { config, expectedVersion, cover })),
  syncPackage(uid: string, version: number, bytes: Uint8Array) {
    const form = new FormData()
    form.append('file', new Blob([bytes as BlobPart], { type: 'application/vnd.apple.watchface' }), uid + '.watchface')
    return data<boolean>(instance.post(path + '/' + encodeURIComponent(uid) + '/versions/' + version + '/package', form, {
      headers: { 'Content-Type': 'multipart/form-data' }, timeout: 120000
    }))
  },
  delete: (uid: string, version: number) => data<boolean>(instance.delete(`${path}/${encodeURIComponent(uid)}`, { params: { version } }))
}

export interface ProductLink {
  productId: string
  productVersion: number
  designVersion: number
}
export interface ProductOptions {
  revision: number
  series: { id: string; name: string }[]
  linked: ProductLink | null
  seriesId: string
  policy: string
}
const submissionPath = '/admin/apple-watch/products/from-design'
export const studioProductApi = {
  options: (uid: string) => data<ProductOptions>(instance.get(submissionPath + '/' + encodeURIComponent(uid))),
  submit(uid: string, version: number, revision: number, seriesId: string, policy: string, bytes: Uint8Array) {
    const form = new FormData()
    for (const [key, value] of Object.entries({ uid, version, revision, seriesId, policy })) form.append(key, String(value))
    form.append('file', new Blob([bytes as BlobPart], { type: 'application/vnd.apple.watchface' }), uid + '.watchface')
    return data<ProductLink>(instance.post(submissionPath, form, { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 120000 }), '运营草稿或设计已变更，请重新选入')
  }
}
