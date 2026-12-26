import instance from '@/config/axios'
import type { ApiResponse } from '@/types/api/api'

export interface FaceSharingSettings {
  publiclyVisible: boolean
  allowRemix: boolean
  copyEligible?: boolean
}
export async function updateFaceSharing(appId: number, settings: Partial<FaceSharingSettings>): Promise<FaceSharingSettings> {
  const result: ApiResponse<FaceSharingSettings> = await instance.patch(`/dsn/products/${appId}/face-sharing`, settings, { suppressForbiddenRedirect: true })
  if (!result.data) throw new Error('Could not save sharing settings. Please try again.')
  return result.data
}
export async function remixFace(designUid: string): Promise<string> {
  const result: ApiResponse<{ designUid: string }> = await instance.post('/dsn/design/create-by-copy', { uid: designUid }, { suppressForbiddenRedirect: true })
  if (!result.data?.designUid) throw new Error('Could not create a copy. Please try again.')
  return result.data.designUid
}

export async function wechatEarlyRelease(appId: number, enabled?: boolean): Promise<boolean> {
  const url = `/dsn/products/${appId}/wechat-early-release`
  const options = { suppressForbiddenRedirect: true }
  const result: ApiResponse<boolean> = enabled === undefined
    ? await instance.get(url, options)
    : await instance.patch(url, null, { ...options, params: { enabled } })
  if (typeof result.data !== 'boolean') throw new Error('Invalid release status')
  return result.data
}
