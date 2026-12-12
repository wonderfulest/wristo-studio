<script setup lang="ts">
import { ref, watch } from 'vue'
import { studioProductApi, type ProductOptions } from './appleDesignApi'
import { buildModularWatchface } from './nativeModularPackage'
import { renderModularPreview } from './modularPreview'
import { decodeDesign } from './modularDesign'
import { useUserStore } from '@/stores/user'

const props = defineProps<{ snapshot: string; version: number; disabled: boolean }>()
const user = useUserStore()
const options = ref<ProductOptions>()
const dialog = ref<HTMLDialogElement>()
const series = ref('')
const policy = ref('free')
const message = ref('')
const busy = ref(false)
let generation = 0
watch(() => [user.userInfo?.id, user.isAdminUser, props.version, props.snapshot, props.disabled], () => {
  generation++
  dialog.value?.close()
  options.value = undefined
  message.value = ''
})
async function open() {
  if (busy.value || props.disabled || !user.isAdminUser) return
  const current = generation
  busy.value = true
  message.value = ''
  try {
    const value = await studioProductApi.options(decodeDesign(props.snapshot).id)
    if (generation !== current) return
    if (value.linked?.designVersion === props.version) {
      message.value = '此版本已选入产品 ' + value.linked.productId
      return
    }
    if (value.linked && !value.seriesId) throw new Error('关联产品不在当前草稿中，请在运营后台核对')
    if (!value.series.length) value.series.push({ id: 'studio-imports', name: 'Studio 选入' })
    series.value = value.seriesId || value.series[0].id
    policy.value = value.policy
    options.value = value
    dialog.value?.showModal()
  } catch (error) {
    if (current === generation) message.value = '无法读取运营草稿 · ' + String(error)
  } finally {
    busy.value = false
  }
}
async function submit() {
  if (!options.value || busy.value || props.disabled || !user.isAdminUser) return
  const current = generation
  const revision = options.value.revision
  busy.value = true
  try {
    const design = decodeDesign(props.snapshot)
    const bytes = await buildModularWatchface(design, await renderModularPreview(design))
    if (current !== generation) return
    const result = await studioProductApi.submit(design.id, props.version, revision, series.value, policy.value, bytes)
    if (current === generation) message.value = '产品 ' + result.productId + ' · V' + result.productVersion + ' 已加入运营草稿，待设备验收'
  } catch (error) {
    if (current === generation) message.value = '选入失败，个人设计已保留 · ' + String(error)
  } finally {
    busy.value = false
    dialog.value?.close()
  }
}
</script>

<template>
  <button :disabled="disabled || busy" :title="disabled ? '请先保存到账户' : ''" @click="open">{{ busy ? '处理中…' : '加入运营草稿' }}</button>
  <span v-if="message" role="status">{{ message }}</span>
  <dialog ref="dialog" @cancel="busy && $event.preventDefault()">
    <form v-if="options" @submit.prevent="submit">
      <strong>{{ options.linked ? '更新产品 ' + options.linked.productId : '加入 Apple Watch 运营草稿' }}</strong>
      <span>{{ decodeDesign(snapshot).name }} · 设计 V{{ version }}</span>
      <label>所属系列
        <select v-model="series" :disabled="busy || !!options.linked">
          <option v-for="item in options.series" :key="item.id" :value="item.id">{{ item.name }}</option>
        </select>
      </label>
      <label>访问权限
        <select v-model="policy" :disabled="busy"><option value="free">免费</option><option value="pro">Pro</option></select>
      </label>
      <p>将表盘文件、照片和预览图交给运营团队。发布前需要确认授权并完成设备验收。</p>
      <footer>
        <button type="button" :disabled="busy" @click="dialog?.close()">取消</button>
        <button type="submit" :disabled="busy">{{ busy ? '正在生成表盘…' : '确认选入' }}</button>
      </footer>
    </form>
  </dialog>
</template>

<style scoped>
dialog { width: min(400px, 90vw); color: #182235; border: 0; border-radius: 16px; padding: 24px; margin: auto; }
dialog::backdrop { background: #101c3059; }
form { display: grid; gap: 16px; }
label, footer { display: flex; justify-content: space-between; align-items: center; }
select { max-width: 70%; padding: 6px; }
p, span { font-size: 13px; line-height: 1.6; white-space: normal; }
button { cursor: pointer; border-radius: 8px; padding: 8px 12px; border: 1px solid #ccd5df; background: white; color: #203148; }
button:disabled { cursor: default; opacity: .55; }
button[type=submit] { color: white; background: #175eab; }
</style>
