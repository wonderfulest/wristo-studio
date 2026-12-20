<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import QrcodeVue from 'qrcode.vue'
import type { FaceDevice } from './catalog'

const props = defineProps<{ appId: number; devices: FaceDevice[]; preferred?: string; token?: string | null; zh: boolean }>()
const tr = (zh: string, en: string) => (props.zh ? zh : en)
const web = computed(() => 'https://www.wristo.io/app/' + props.appId)
const install = ref(false)
const wechat = ref(props.zh)
watch(
  () => props.zh,
  (zh) => (wechat.value = zh)
)
const device = ref('')
watch(
  () => [props.devices, props.preferred],
  () => {
    if (!device.value || !props.devices.some((d) => d.deviceId === device.value)) device.value = props.devices.find((d) => d.deviceId === props.preferred)?.deviceId || ''
  },
  { immediate: true }
)
const mini = ref('')
const payload = ref('')
const state = ref('')
const retry = ref(0)
function miniFailed() {
  mini.value = ''
  state.value = 'miniError'
}
let build = false
function requestBuild() {
  build = true
  retry.value++
}
const messages = computed<Record<string, string>>(() => ({
  loading: tr('正在加载…', 'Loading…'),
  login: tr('请先登录后使用会员安装', 'Sign in for member installation.'),
  premium: tr('此表盘需要大会员权限才能快捷安装', 'Premium is required for this installation.'),
  missing: tr('此型号尚未生成安装包', 'No package yet for this model.'),
  pending: tr('正在打包，完成后自动显示安装码', 'Preparing the package. The code will appear automatically.'),
  failed: tr('打包失败，请重新生成', 'Build failed. Please rebuild.'),
  error: tr('暂时无法获取安装码', 'Installation code unavailable.'),
  miniError: tr('小程序码暂不可用，可切换普通二维码', 'WeChat code unavailable. Try the standard QR code.'),
  unavailable: tr('此型号暂不支持快捷安装', 'Quick install unavailable for this model.')
}))

watch(
  [install, wechat, device, () => props.token, retry],
  (_, __, cleanup) => {
    payload.value = ''
    state.value = ''
    const id = device.value
    const prg = install.value
    const submit = build
    build = false
    if (prg ? !id : !wechat.value || mini.value) return
    const controller = new AbortController()
    let timer: ReturnType<typeof setTimeout>
    cleanup(() => {
      controller.abort()
      clearTimeout(timer)
    })
    const path = '/wristo-api/public/products/app/' + props.appId + '/prg'
    async function load(post = false) {
      try {
        const url = prg ? path + (post ? '/build' : '?deviceId=' + encodeURIComponent(id)) : '/wristo-api/public/miniapp/share/' + props.appId + '/code'
        const response = await fetch(url, {
          method: !prg || post ? 'POST' : 'GET',
          credentials: 'omit',
          cache: 'no-store',
          signal: controller.signal,
          headers: { ...(prg && props.token ? { Authorization: 'Bearer ' + props.token } : {}), ...(post ? { 'Content-Type': 'application/json' } : {}) },
          body: post ? JSON.stringify({ deviceId: id }) : undefined
        })
        const result = response.ok ? await response.json() : { code: response.status }
        if (controller.signal.aborted) return
        if (!prg) {
          if (result.code !== 0 || !result.data?.code?.startsWith('iVBORw0KGgo')) throw Error()
          mini.value = 'data:image/png;base64,' + result.data.code
          state.value = ''
          return
        }
        if (result.code !== 0) {
          state.value = ({ 400: 'unavailable', 401: 'login', 403: 'premium', 404: 'unavailable' } as Record<number, string>)[result.code] || 'error'
          return
        }
        const data = result.data
        if (data.deviceId !== id) throw Error()
        if (['processing', 'init', 'pending', 'cancel_requested'].includes(data.status)) {
          state.value = 'pending'
          timer = setTimeout(() => load(), 5000)
        } else if (data.status === 'available') {
          const link = new URL(data.downloadUrl)
          const code = 'wristo-prg:v1:' + link.href
          if (link.protocol !== 'https:' || link.username || link.password || code.length > 2300) throw Error()
          payload.value = code
          state.value = ''
        } else state.value = ['missing', 'failed'].includes(data.status) ? data.status : 'unavailable'
      } catch {
        if (!controller.signal.aborted) state.value = prg ? 'error' : 'miniError'
      }
    }
    state.value = 'loading'
    void load(submit)
  },
  { immediate: true }
)
</script>

<template>
  <div class="product-qr">
    <div class="switch">
      <button type="button" :aria-pressed="!install" @click="install = false">{{ tr('查看详情', 'View details') }}</button>
      <button type="button" :aria-pressed="install" @click="install = true">{{ tr('安装到手表', 'Install on watch') }}</button>
    </div>
    <div aria-live="polite">
      <template v-if="install">
        <strong>{{ tr('用 Wristo iOS 扫码安装', 'Scan with Wristo for iOS') }}</strong>
        <p>{{ tr('打开「设备」→「快捷安装」→ 扫码', 'Devices → Quick install → Scan') }}</p>
        <label v-if="devices.length">
          {{ tr('手表型号', 'Watch model') }}
          <select v-model="device">
            <option disabled value="">{{ tr('请选择手表型号', 'Choose a model') }}</option>
            <option v-for="d in devices" :key="d.deviceId" :value="d.deviceId">{{ d.displayName || d.deviceId }}</option>
          </select>
        </label>
        <p v-else>{{ tr('暂无兼容型号', 'No compatible models listed.') }}</p>
        <template v-if="payload">
          <QrcodeVue :value="payload" :size="216" :margin="4" level="M" render-as="svg" />
          <p>{{ tr('PRG 快捷安装 · 扫码后核对手表，再通过蓝牙发送', 'PRG · Verify your watch before sending via Bluetooth.') }}</p>
        </template>
      </template>
      <template v-else-if="wechat">
        <strong>{{ tr('用微信扫一扫', 'Scan with WeChat') }}</strong>
        <p>{{ tr('在 Wristo 小程序查看这款表盘', 'View this face in the Wristo Mini Program') }}</p>
        <img v-if="mini" :src="mini" :alt="tr('微信小程序码', 'WeChat Mini Program code')" @error="miniFailed" />
      </template>
      <template v-else>
        <strong>{{ tr('用手机相机扫一扫', 'Scan with your camera') }}</strong>
        <p>{{ tr('也可以用 Wristo 首页扫一扫查看详情', 'Or use the scanner on Wristo Home.') }}</p>
        <QrcodeVue :value="web" :size="204" :margin="4" level="M" render-as="svg" />
      </template>
      <p v-if="state">{{ messages[state] }}</p>
      <button v-if="['missing', 'failed'].includes(state)" type="button" @click="requestBuild">{{ tr('生成 PRG 安装包', 'Build PRG') }}</button>
      <button v-else-if="state && !['pending', 'loading'].includes(state)" type="button" @click="retry++">{{ tr('重试', 'Retry') }}</button>
    </div>
    <button v-if="!install" type="button" @click="wechat = !wechat">
      {{ wechat ? tr('不用微信？切换到普通二维码 ›', 'Use standard QR code ›') : tr('切换到微信小程序 ›', 'Use WeChat Mini Program ›') }}
    </button>
    <a :href="web" target="_blank" rel="noopener noreferrer">{{ tr('打开 Wristo 网页 ↗', 'Open on Wristo ↗') }}</a>
  </div>
</template>

<style scoped>
.product-qr {
  margin-top: 16px;
  border: 1px solid var(--studio-border);
  border-radius: 14px;
  padding: 14px;
  text-align: center;
  color: var(--studio-text-muted);
  font-size: 13px;
  line-height: 1.5;
}
.switch {
  display: flex;
  background: var(--studio-surface-soft);
  border-radius: 10px;
  padding: 4px;
}
button,
a {
  color: var(--studio-primary);
  font: inherit;
  font-weight: 600;
  background: none;
  border: none;
  cursor: pointer;
  padding: 9px 4px;
}
.switch button {
  flex: 1;
  color: inherit;
  border-radius: 7px;
}
button[aria-pressed='true'] {
  background: var(--studio-surface-raised);
  color: var(--studio-primary);
  box-shadow: 0 1px 4px #162c3422;
}
strong {
  display: block;
  color: var(--studio-text);
  font-size: 17px;
  margin-top: 16px;
}
p {
  margin: 6px 0;
}
svg,
img {
  display: block;
  width: min(216px, 100%);
  height: auto;
  margin: 12px auto;
  background: white;
  border-radius: 8px;
}
select {
  max-width: 100%;
  margin: 6px auto;
  display: block;
  padding: 8px;
  background: var(--studio-surface-raised);
  border: 1px solid var(--studio-border);
  border-radius: 8px;
  color: var(--studio-text);
  font: inherit;
}
a {
  display: block;
  border-top: 1px solid var(--studio-border);
  text-decoration: none;
  margin-top: 10px;
  padding-bottom: 0;
}
</style>
