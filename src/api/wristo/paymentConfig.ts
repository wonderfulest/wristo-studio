import instance from '@/config/axios'
import type { ApiResponse } from '@/types/api/api'

export interface PaymentConfig {
  paymentMethod: string
  price: number
  trialLasts: number
  version: number
  designVersion?: number
}
export const paymentConfigApi = {
  get: (uid: string): Promise<ApiResponse<PaymentConfig>> => instance.get(`/dsn/design/${encodeURIComponent(uid)}/payment`),
  save: (uid: string, config: Omit<PaymentConfig, 'version' | 'designVersion'> & { expectedVersion: number; expectedDesignVersion: number }): Promise<ApiResponse<PaymentConfig>> =>
    instance.put(`/dsn/design/${encodeURIComponent(uid)}/payment`, config),
}
