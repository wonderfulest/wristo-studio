<template>
  <el-dialog
    v-model="visible"
    :title="t('designerSettings.title')"
    :close-on-click-modal="false"
    :width="'90%'"
    append-to-body
    :modal="false"
    modal-penetrable
    class="designer-config-dialog"
  >
    <el-form :model="form" label-width="100px">
      <el-form-item :label="t('designerSettings.paymentMethod')">
        <el-select v-model="form.defaultPaymentMethod" @change="changePaymentMethod" :placeholder="t('designerSettings.selectMethod')">
          <el-option :label="t('designerSettings.none')" value="none" />
          <el-option label="WPay" value="wpay" />
          <el-option v-if="userStore.isAdminUser" :label="t('payment.garminOfficial')" value="garmin" />
        </el-select>
      </el-form-item>
      <el-form-item v-if="templatePaymentMethod !== 'free'" :label="t('designerSettings.defaultPrice')">
        <div class="price-row">
          <el-select v-model="form.defaultPrice" style="min-width: 160px">
            <el-option v-for="price in garminPriceTiers" :key="price" :value="price" :label="'USD $' + price.toFixed(2)" />
          </el-select>
          <span v-if="invalidPrice" role="alert">{{ t('payment.selectPriceTier') }}</span>
          <span v-if="form.defaultPaymentMethod !== 'garmin'" class="currency-label">{{ form.defaultCurrency || 'USD' }}</span>
        </div>
        <small v-if="Number(form.defaultPrice) > 0 && Number(form.defaultPrice) < 1.99">{{ t('payment.paddleFloor') }}</small>
      </el-form-item>
      <el-form-item :label="t('designerSettings.descriptionTemplate')">
        <div class="template-payment-tip">{{ t('designerSettings.templatePaymentTip') }}</div>
        <DescriptionLanguageTabs v-model="templateLanguage" :languages="templateLanguages" :fixed-languages="templateLanguages" :disabled="saving" @add="addTemplateLanguage" />
        <TemplateTextEditor
          :key="`${templatePaymentMethod}:${templateLanguage}`"
          :model-value="getDescriptionTemplate(form, templatePaymentMethod, templateLanguage)"
          @update:model-value="setDescriptionTemplate(form, templatePaymentMethod, templateLanguage, $event)"
          :user-id="userStore.userInfo?.id || 0"
          :product-id="previewProductId"
          :placeholder="t('designerSettings.descriptionPlaceholder')"
        />
      </el-form-item>
      <el-form-item :label="t('designerSettings.autoPublish')">
        <el-switch v-model="autoPublish" disabled/>
      </el-form-item>
      <el-form-item :label="t('designerSettings.active')">
        <el-switch v-model="active" disabled/>
      </el-form-item>
    </el-form>
    <template #footer>
      <span class="dialog-footer">
        <el-button @click="visible = false">{{ t('common.cancel') }}</el-button>
        <el-button type="primary" :loading="saving" :disabled="invalidPrice" @click="handleSave">{{ t('common.save') }}</el-button>
      </span>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { garminPriceTiers, normalizeGarminPrice } from '@/utils/garminPriceTiers'
import { computed, defineAsyncComponent, ref, reactive } from 'vue'
import { useUserStore } from '@/stores/user'
import { designerDefaultConfigApi } from '@/api/wristo/designerDefaultConfig'
import type { DesignerDefaultConfigVO, DesignerDefaultConfigUpdateDTO, DesignerDefaultConfigCreateDTO } from '@/types/api/designer-default-config'
import { useI18n } from '@/i18n'
import { getDescriptionTemplate, setDescriptionTemplate } from '@/utils/descriptionTemplateLanguage'

import DescriptionLanguageTabs from '@/components/common/DescriptionLanguageTabs.vue'

const templateLanguage = ref('en')
const addedTemplateLanguages = ref<string[]>([])
const templateLanguages = computed(() => [...new Set(['en', 'zh', ...Object.keys(form.descriptionTemplates || {}), ...addedTemplateLanguages.value])])
const addTemplateLanguage = (language: string) => { addedTemplateLanguages.value.push(language) }

const TemplateTextEditor = defineAsyncComponent(() => import('@/components/inputs/TemplateTextEditor.vue'))

const emit = defineEmits<{ (event: 'saved'): void }>()
const visible = ref(false)
const loading = ref(false)
const saving = ref(false)

const form = reactive<DesignerDefaultConfigVO>({
  id: 0,
  userId: 0,
  defaultPaymentMethod: null,
  defaultPrice: 1.99,
  defaultCurrency: 'USD',
  descriptionTemplate: null,
  descriptionTemplates: {},
  descriptionTemplateZh: null,
  descriptionTemplateFreeZh: null,
  descriptionTemplateFree: null,
  descriptionTemplateGarminZh: null,
  descriptionTemplateGarmin: null,
  enableAutoPublish: 0,
  isActive: 1
})

function changePaymentMethod() {
  if (templatePaymentMethod.value !== 'free') {
    form.defaultPrice = normalizeGarminPrice(form.defaultPrice)
    form.defaultCurrency = 'USD'
  }
}
const autoPublish = ref(true)
const active = ref(true)
const templatePaymentMethod = computed(() => {
  const method = form.defaultPaymentMethod
  return method === 'garmin' ? 'garmin' : (method === 'none' || method === 'free') ? 'free' : 'wpay'
})
const userStore = useUserStore()
const { t } = useI18n()

const load = async () => {
  const uid = userStore.userInfo?.id
  if (!uid) return
  loading.value = true
  try {
    const res = await designerDefaultConfigApi.getByUserId(uid)
    const data = res.data
    if (data) {
      form.id = data.id || 0
      form.userId = data.userId
      form.defaultPaymentMethod = data.defaultPaymentMethod
      form.defaultPrice = data.defaultPrice ?? 1.99
      form.defaultCurrency = data.defaultCurrency
      form.descriptionTemplates = JSON.parse(JSON.stringify(data.descriptionTemplates || {}))
      form.descriptionTemplate = data.descriptionTemplate
      form.descriptionTemplateZh = data.descriptionTemplateZh
      form.descriptionTemplateFreeZh = data.descriptionTemplateFreeZh ?? null
      form.descriptionTemplateFree = data.descriptionTemplateFree ?? null
      form.descriptionTemplateGarminZh = data.descriptionTemplateGarminZh ?? null
      form.descriptionTemplateGarmin = data.descriptionTemplateGarmin ?? null
      form.enableAutoPublish = data.enableAutoPublish
      form.isActive = data.isActive
      autoPublish.value = (data.enableAutoPublish ?? 0) === 1
      active.value = (data.isActive ?? 0) === 1
    } else {
      form.descriptionTemplate = null
      form.descriptionTemplateZh = null
      form.descriptionTemplateFree = null
      form.descriptionTemplateFreeZh = null
      form.descriptionTemplateGarmin = null
      form.descriptionTemplateGarminZh = null
      form.descriptionTemplates = {}
      form.userId = uid
      form.id = 0
      autoPublish.value = false
      active.value = true
    }
  } finally {
    loading.value = false
  }
}



const invalidPrice = computed(() => templatePaymentMethod.value !== 'free' && !garminPriceTiers.includes(form.defaultPrice as number))
const handleSave = async () => {
  if (invalidPrice.value) return
  saving.value = true
  try {
    if (!form.id) {
      const createDto: DesignerDefaultConfigCreateDTO = {
        userId: form.userId,
        defaultPaymentMethod: form.defaultPaymentMethod,
        defaultPrice: form.defaultPrice,
        defaultCurrency: form.defaultCurrency,
        descriptionTemplate: form.descriptionTemplate,
        descriptionTemplates: form.descriptionTemplates,
        descriptionTemplateZh: form.descriptionTemplateZh,
        descriptionTemplateFreeZh: form.descriptionTemplateFreeZh,
        descriptionTemplateFree: form.descriptionTemplateFree,
        descriptionTemplateGarminZh: form.descriptionTemplateGarminZh,
        descriptionTemplateGarmin: form.descriptionTemplateGarmin,
        enableAutoPublish: autoPublish.value ? 1 : 0,
        isActive: active.value ? 1 : 0
      }
      const res = await designerDefaultConfigApi.create(createDto)
      if (res.data) {
        form.id = res.data.id
        visible.value = false
        emit('saved')
      }
    } else {
      const dto: DesignerDefaultConfigUpdateDTO = {
        id: form.id,
        userId: form.userId,
        defaultPaymentMethod: form.defaultPaymentMethod,
        defaultPrice: form.defaultPrice,
        defaultCurrency: form.defaultCurrency,
        descriptionTemplate: form.descriptionTemplate,
        descriptionTemplates: form.descriptionTemplates,
        descriptionTemplateZh: form.descriptionTemplateZh,
        descriptionTemplateFreeZh: form.descriptionTemplateFreeZh,
        descriptionTemplateFree: form.descriptionTemplateFree,
        descriptionTemplateGarminZh: form.descriptionTemplateGarminZh,
        descriptionTemplateGarmin: form.descriptionTemplateGarmin,
        enableAutoPublish: autoPublish.value ? 1 : 0,
        isActive: active.value ? 1 : 0
      }
      const res = await designerDefaultConfigApi.update(dto)
      if (res.data) {
        visible.value = false
        emit('saved')
      }
    }
  } finally {
    saving.value = false
  }
}

const previewProductId = ref<number>()
const show = async (productId?: number, paymentMethod?: string) => {
  templateLanguage.value = 'en'
  addedTemplateLanguages.value = []
  previewProductId.value = productId
  await load()
  if (paymentMethod != null) {
    form.defaultPaymentMethod = paymentMethod === 'free' ? 'none' : paymentMethod
  }
  visible.value = true
}

defineExpose({ show })
</script>

<style scoped>
.template-payment-tip { width: 100%; color: var(--studio-text-muted); font-size: 12px; margin: 8px 0; }
.price-row {
  display: flex;
  align-items: center;
  gap: 12px;
}
.currency-label {
  color: var(--studio-text-muted);
  font-weight: 600;
}

/* Dialog responsive layout */
:deep(.designer-config-dialog .el-dialog) {
  width: 80vw !important;
  max-width: 960px;
}

:deep(.designer-config-dialog .el-dialog__body) {
  max-height: 70vh;
  overflow-y: auto;
}

/* Reduce bottom blank space below the last form item */
.designer-config-dialog :deep(.el-form) {
  margin-bottom: 0;
}
.designer-config-dialog :deep(.el-form-item:last-child) {
  margin-bottom: 0;
}

/* Narrow screen optimizations */
@media (max-width: 768px) {
  :deep(.designer-config-dialog .el-dialog) {
    width: 95vw !important;
    margin: 4vh auto;
  }
  :deep(.designer-config-dialog .el-dialog__body) {
    padding: 12px 12px 8px 12px;
    max-height: 72vh;
  }
  /* Shrink label width to avoid overflow on small screens */
  .designer-config-dialog :deep(.el-form-item__label) {
    width: 110px !important;
  }
  .designer-config-dialog :deep(.el-form-item__content) {
    margin-left: 110px !important;
  }
}

/* Ensure TemplateTextEditor fits within dialog width */
.designer-config-dialog :deep(.template-editor) {
  width: 100%;
  max-width: 100%;
  overflow: hidden;
}
.designer-config-dialog :deep(.template-editor.has-sidebar) {
  grid-template-columns: 1fr 280px;
}
.designer-config-dialog :deep(.editor),
.designer-config-dialog :deep(.sidebar) {
  min-width: 0;
}

@media (max-width: 900px) {
  .designer-config-dialog :deep(.template-editor) {
    grid-template-columns: 1fr !important;
  }
  .designer-config-dialog :deep(.sidebar) {
    border-left: none;
    border-top: 1px solid var(--studio-border);
    padding-left: 0;
    padding-top: 12px;
  }
}
 
</style>
