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
async function data<T>(request: Promise<ApiResponse<T>>): Promise<T> {
  try {
    const result = await request
    if (result.code !== 0 || result.data == null) throw new Error(result.msg || '云端请求失败')
    return result.data
  } catch (error: any) {
    if (error?.response?.status === 409) throw new Error('云端设计已更新或删除，请重新打开；也可另存副本保留当前修改。')
    throw new Error(error?.response?.data?.msg || error?.msg || error?.message || '云端请求失败，请重试')
  }
}
export const appleDesignApi = {
  list: (page = 1, name = '') => data<AppleDesignPage>(instance.get(path, { params: { page, size: 20, name } })),
  get: (uid: string) => data<AppleDesignDetail>(instance.get(`${path}/${encodeURIComponent(uid)}`)),
  save: (config: ModularDesign, expectedVersion: number, cover?: string) =>
    data<{ uid: string; version: number }>(instance.put(`${path}/${encodeURIComponent(config.id)}`, { config, expectedVersion, cover })),
  delete: (uid: string, version: number) => data<boolean>(instance.delete(`${path}/${encodeURIComponent(uid)}`, { params: { version } }))
}
