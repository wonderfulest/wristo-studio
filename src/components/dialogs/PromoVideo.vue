<template>
  <div class="promo">
    <video v-if="url" :key="url" :src="url" controls playsinline preload="metadata" @error="failed = true" />
    <div>
      <input ref="picker" type="file" hidden accept=".mp4,.mov,video/mp4,video/quicktime" @change="selectFile" />
      <div v-if="failed" role="alert">
        {{ t('goLive.promoError') }}
        <el-button link type="primary" :disabled="busy" @click="load">{{ t('goLive.promoRetry') }}</el-button>
      </div>
      <el-button v-if="loaded" :loading="busy" @click="picker?.click()">
        {{ url ? t('goLive.promoReplace') : t('common.upload') }}
      </el-button>
      <el-popconfirm v-if="url" :title="t('goLive.promoDelete')" @confirm="removeVideo()">
        <template #reference>
          <el-button type="danger" text :disabled="busy">{{ t('common.delete') }}</el-button>
        </template>
      </el-popconfirm>
      <p v-if="stage" role="status">{{ t('goLive.promo.' + stage) }}</p>
      <p v-if="pending" role="status">{{ t('goLive.promo.pending') }}</p>
      <p>{{ t('goLive.promoHint') }}</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import instance from '@/config/axios'
import { useI18n } from '@/i18n'
import type { ApiResponse } from '@/types/api/api'

import { dualUpload, encodePromo, type Stage, type PromoResult } from '@/api/wristo/promoUpload'

const stage = ref<Stage>()
const pending = ref(false)
const dualSupported = ref(false)
const props = defineProps<{ uid: string }>()
const { t } = useI18n()
const endpoint = '/dsn/design/' + encodeURIComponent(props.uid) + '/promo-video'
const picker = ref<HTMLInputElement>()
const url = ref('')
const busy = ref(false)
const failed = ref(false)
const loaded = ref(false)

async function request(method: 'get' | 'post' | 'delete', file?: File) {
  if (busy.value) return
  busy.value = true
  try {
    let data: PromoResult
    if (file && dualSupported.value) {
      stage.value = 'encoding'
      const video = await encodePromo(file)
      data = await dualUpload(endpoint, video, value => { stage.value = value })
    } else {
      // Older API versions still accept the original multipart request during rollout.
      const form = file ? new FormData() : undefined
      if (file) form?.append('file', file)
      const result = await instance.request<never, ApiResponse<PromoResult>>({
        url: endpoint, method, data: form, timeout: 180000,
        headers: form ? { 'Content-Type': 'multipart/form-data' } : undefined,
      })
      if (result.code !== 0 || !result.data) throw new Error(result.msg)
      data = result.data
      if (method === 'get') dualSupported.value = !!data.dualUpload
    }
    url.value = data.url || ''
    pending.value = data.chinaStatus === 'pending'
    failed.value = false
    loaded.value = true
    if (method === 'post') ElMessage.success(t('goLive.promoSaved'))
  } catch (error) {
    if (method === 'get') failed.value = true
    else ElMessage.error(error instanceof Error && error.message || t('goLive.promoError'))
  } finally {
    stage.value = undefined
    busy.value = false
  }
}

const load = () => request('get')
const removeVideo = () => request('delete')
onMounted(load)

function selectFile(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  if (!/\.(mov|mp4)$/i.test(file.name) || !file.size || file.size > 50 * 1024 * 1024) {
    ElMessage.warning(t('goLive.promoHint'))
    return
  }
  void request('post', file)
}
</script>

<style scoped>
.promo { display: flex; align-items: center; flex-wrap: wrap; gap: 16px; width: 100%; }
.promo > div { flex: 1 1 220px; }
video { max-width: 100%; max-height: 360px; background: black; border-radius: 12px; }
p { margin: 8px 0 0; color: var(--el-text-color-secondary); font-size: 13px; line-height: 1.6; }
</style>
