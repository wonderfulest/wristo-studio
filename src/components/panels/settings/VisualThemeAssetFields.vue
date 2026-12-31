<template>
  <section class="asset-fields">
    <h4>{{ t('visualTheme.assets') }}</h4>
    <p v-if="visibleFields.length < fields.length" class="asset-hint">
      {{ t('visualTheme.unavailableAssetHint') }}
    </p>
    <div class="asset-grid">
      <div v-for="field in visibleFields" :key="field.slot" class="asset-field">
        <div class="asset-field-header">
          <span>{{ t(field.label) }}</span>
          <el-button
            v-if="theme.assets[field.slot]"
            text
            size="small"
            :data-clear-slot="field.slot"
            :aria-label="t('visualTheme.clearAssetAria', { name: t(field.label) })"
            @click="emit('updateAsset', field.slot, null)"
          >
            {{ t('visualTheme.clearAsset') }}
          </el-button>
        </div>
        <el-image
          v-if="field.slot === 'background' && theme.assets.background?.imageUrl"
          :src="theme.assets.background.imageUrl"
          fit="contain"
          style="width: 120px; height: 120px"
        />
        <AssetPicker
          v-if="field.slot !== 'background'"
          :selected-url="theme.assets[field.slot]?.imageUrl || ''"
          :selected-asset-id="theme.assets[field.slot]?.assetId ?? undefined"
          :asset-type="field.assetType"
          :on-select="(url, asset) => selectAsset(field.slot, url, asset)"
          :on-upload="(url, asset) => selectAsset(field.slot, url, asset)"
        />
        <CenterCapGeometrySettings
          v-if="field.slot === 'centerCap'"
          :model="{ ...baseCenterCap, ...theme.assets.centerCap }"
          @update="updateCapGeometry"
        />
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import CenterCapGeometrySettings from '@/elements/dials/centerCap/CenterCapGeometrySettings.vue'
import AssetPicker from '@/components/asset-picker/index.vue'
import { useI18n } from '@/i18n'
import type { AnalogAssetType, AnalogAssetVO } from '@/types/api/analog-asset'
import type { VisualTheme, VisualThemeAssetRef, VisualThemeAssetSlot } from '@/types/visualTheme'

const props = withDefaults(defineProps<{
  theme: VisualTheme
  availableSlots?: VisualThemeAssetSlot[]
  baseCenterCap?: Record<string, any>
}>(), {
  availableSlots: () => ['background', 'hourHand', 'minuteHand', 'secondHand', 'fourthHand', 'centerCap'],
})
const emit = defineEmits<{
  updateAsset: [slot: VisualThemeAssetSlot, asset: VisualThemeAssetRef | null]
}>()
const { t } = useI18n()

const fields: Array<{ slot: VisualThemeAssetSlot; label: string; assetType: AnalogAssetType }> = [
  { slot: 'background', label: 'visualTheme.background', assetType: 'image' },
  { slot: 'hourHand', label: 'visualTheme.hourHand', assetType: 'hour' },
  { slot: 'minuteHand', label: 'visualTheme.minuteHand', assetType: 'minute' },
  { slot: 'secondHand', label: 'visualTheme.secondHand', assetType: 'second' },
  { slot: 'fourthHand', label: 'visualTheme.fourthHand', assetType: 'hour' },
  { slot: 'centerCap', label: 'visualTheme.centerCap', assetType: 'center_cap' },
]
const visibleFields = computed(() => fields.filter((field) => props.availableSlots.includes(field.slot)))

const selectAsset = (slot: VisualThemeAssetSlot, url: string, asset: AnalogAssetVO) => {
  if (slot === 'background') return
  const originalUrl = asset?.file?.url || asset?.file?.previewUrl || url
  const next: VisualThemeAssetRef = {
    assetId: Number.isInteger(asset?.id) ? asset.id : null,
    imageUrl: originalUrl || null,
  }
  if (slot === 'centerCap') {
    for (const field of ['targetSize', 'left', 'top'] as const) {
      const value = props.theme.assets.centerCap?.[field]
      if (value !== undefined) next[field] = value
    }
  }
  emit('updateAsset', slot, next)
}
function updateCapGeometry(patch: Record<string, number>): void {
  const base = props.baseCenterCap
  emit('updateAsset', 'centerCap', {
    assetId: base?.assetId ?? null,
    imageUrl: base?.imageUrl ?? null,
    ...props.theme.assets.centerCap,
    ...patch,
  })
}
</script>

<style scoped>
.asset-fields {
  display: grid;
  gap: 10px;
}

.asset-fields h4 {
  margin: 0;
  font-size: 13px;
}

.asset-hint {
  margin: 0;
  color: var(--studio-text-muted);
  font-size: 12px;
}

.asset-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.asset-field {
  display: grid;
  gap: 6px;
  color: var(--studio-text-muted);
  font-size: 12px;
  font-weight: 700;
}

.asset-field-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

@media (max-width: 720px) {
  .asset-grid {
    grid-template-columns: 1fr;
  }
}
</style>
