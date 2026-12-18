<template>
  <section class="payment-settings" :aria-busy="busy">
    <p>{{ t(unifiedSave ? 'payment.unifiedSaveHint' : 'payment.independentHint') }}</p>
    <p v-if="error" role="alert">{{ error }} <el-button @click="load">{{ t('common.retry') }}</el-button></p>
    <template v-if="saved">
      <el-form-item :label="t('submitDesign.paymentMethod')">
        <el-select v-model="draft.paymentMethod" :disabled="busy || locked" @change="changeMethod">
          <el-option value="free" :label="t('payment.free')" />
          <el-option value="wpay" label="WPay" :disabled="!canPaid" />
          <el-option value="garmin" :label="t('payment.garminOfficial')" :disabled="!canPaid" />
          <el-option v-if="draft.paymentMethod === 'kpay'" value="kpay" label="KPay" />
        </el-select>
        <p v-if="locked">{{ t('payment.methodLockedAfterPublish') }}</p>
      </el-form-item>
      <el-form-item v-if="draft.paymentMethod !== 'free'" :label="t('submitDesign.price')">
        <el-select v-if="draft.paymentMethod === 'garmin' || draft.paymentMethod === 'wpay'" v-model="draft.price" :disabled="busy" style="min-width: 160px">
          <el-option v-for="price in garminPriceTiers" :key="price" :value="price" :label="'USD $' + price.toFixed(2)" />
        </el-select>
        <el-input-number v-else v-model="draft.price" :disabled="busy" :min="1.99" :max="9.99" :precision="2" />
        <p v-if="invalidPrice" role="alert">{{ t('payment.selectPriceTier') }}</p>
        <small v-if="Number(draft.price) > 0 && Number(draft.price) < 1.99">{{ t('payment.paddleFloor') }}</small>
      </el-form-item>
      <el-form-item v-if="draft.paymentMethod !== 'garmin'" :label="t(draft.paymentMethod === 'free' ? 'payment.codeDelayHours' : 'submitDesign.trialDuration')">
        <el-input-number v-model="draft.trialLasts" :disabled="busy" :min="-1" :max="720" :step="0.25" />
      </el-form-item>
      <el-button data-testid="save-payment" :disabled="busy || invalidPrice || (!dirty && saved.version > 0) || !!error" @click="save()">{{ t('payment.saveSettings') }}</el-button>
      <span v-if="dirty"> {{ t('payment.unsavedSettings') }}</span>
    </template>
  </section>
</template>
<script setup lang="ts">
import { garminPriceTiers, normalizeGarminPrice } from '@/utils/garminPriceTiers'
import { computed, reactive, ref, watch } from 'vue'
import { paymentConfigApi, type PaymentConfig } from '@/api/wristo/paymentConfig'
import { useI18n } from '@/i18n'
import { useUserStore } from '@/stores/user'
import { useMessageStore } from '@/stores/message'
const props = defineProps<{ designUid: string; designVersion?: number; lastGoLive?: string | number | null; unifiedSave?: boolean }>()
const emit = defineEmits<{ (event: 'loaded', config: PaymentConfig): void; (event: 'saved', config: PaymentConfig): void }>()
const { t } = useI18n()
const user = useUserStore()
const messages = useMessageStore()
const canPaid = computed(() => user.isAdminUser || user.isMerchantUser)
const locked = computed(() => !!props.lastGoLive && !user.isAdminUser)
const busy = ref(false)
const error = ref('')
const saved = ref<PaymentConfig | null>(null)
const draft = reactive({ paymentMethod: 'free', price: 0, trialLasts: 0.25 })
const invalidPrice = computed(() => ['wpay', 'garmin'].includes(draft.paymentMethod) && !garminPriceTiers.includes(draft.price))
let generation = 0
const dirty = computed(() => !!saved.value && (draft.paymentMethod !== saved.value.paymentMethod || draft.price !== saved.value.price || draft.trialLasts !== saved.value.trialLasts))
function apply(config: PaymentConfig) {
  saved.value = { ...config }
  Object.assign(draft, { paymentMethod: config.paymentMethod, price: config.price, trialLasts: config.trialLasts })
  emit('loaded', config)
}
function changeMethod() {
  if (draft.paymentMethod === 'free') draft.price = 0
  else if (draft.paymentMethod === 'garmin' || draft.paymentMethod === 'wpay') {
    draft.price = normalizeGarminPrice(draft.price)
  }
  if (draft.paymentMethod === 'garmin') {
    draft.trialLasts = 0
  }
}
async function load() {
  const token = ++generation
  saved.value = null; error.value = ''; busy.value = true
  try {
    const response = await paymentConfigApi.get(props.designUid)
    if (token !== generation) return
    if (response.code !== 0 || !response.data) throw new Error(response.msg || t('common.loadFailed'))
    apply(response.data)
  } catch (e) { if (token === generation) error.value = e instanceof Error ? e.message : t('common.loadFailed') }
  finally { if (token === generation) busy.value = false }
}
async function save(notify = true): Promise<boolean> {
  if (!saved.value || busy.value || error.value || invalidPrice.value) return false
  const token = generation
  const uid = props.designUid
  busy.value = true
  try {
    const expectedDesignVersion = props.designVersion ?? saved.value.designVersion
    if (expectedDesignVersion == null) throw new Error(t('payment.saveBeforeSubmit'))
    const response = await paymentConfigApi.save(uid, { ...draft, expectedVersion: saved.value.version, expectedDesignVersion })
    if (token !== generation) return false
    if (response.code !== 0 || !response.data) throw new Error(response.msg || t('common.saveFailed'))
    apply(response.data); emit('saved', response.data)
    if (notify) messages.success(t('common.savedSuccessfully'))
    return true
  } catch (e) {
    if (token === generation) error.value = e instanceof Error ? e.message : t('common.saveFailed')
    return false
  }
  finally { if (token === generation) busy.value = false }
}
async function saveIfChanged(): Promise<boolean> {
  if (busy.value || error.value || !saved.value || invalidPrice.value) {
    messages.error(t('payment.saveBeforeSubmit'))
    return false
  }
  return dirty.value || saved.value.version === 0 ? save(false) : true
}
function assertSaved() {
  if (busy.value || error.value || !saved.value || saved.value.version === 0 || dirty.value || invalidPrice.value) { messages.error(t('payment.saveBeforeSubmit')); return false }
  return true
}
watch(() => props.designUid, load, { immediate: true })
defineExpose({ saveIfChanged, assertSaved, version: computed(() => saved.value?.version), load })
</script>
<style scoped>
.payment-settings { padding: 16px; margin: 16px 0; border: 1px solid var(--studio-border); border-radius: 8px; }
.payment-settings > p, .payment-settings > span { font-size: 13px; color: var(--studio-text-muted); }
</style>
