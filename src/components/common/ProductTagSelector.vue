<script setup lang="ts">
import { computed, ref } from 'vue'
import { MAX_PRODUCT_TAGS, matchPastedTags } from '../dialogs/goLiveTags'
import { ElMessage } from 'element-plus'
import { useI18n } from '@/i18n'
import type { ProductTag } from '@/types/api/productTag'
import { limitTagSelection } from './styleTagSelection'

const props = withDefaults(
  defineProps<{
    tagIds: number[]
    tags: ProductTag[]
    loading?: boolean
    disabled?: boolean
    limit?: number
    showGeneration?: boolean
    canGenerate?: boolean
    generating?: boolean
    generationStatus?: string
  }>(),
  {
    loading: false,
    disabled: false,
    limit: MAX_PRODUCT_TAGS,
    showGeneration: true,
    canGenerate: false,
    generating: false,
    generationStatus: 'ready'
  }
)

const emit = defineEmits<{
  (event: 'update:tagIds', value: number[]): void
  (event: 'generate'): void
}>()

const { t } = useI18n()

const editing = ref(false)
const query = ref('')
const pastedText = ref('')
const unavailable = computed(() => props.disabled || props.loading || props.generating)
const visibleTags = computed(() => {
  const term = query.value.trim().toLowerCase()
  return props.tags.filter(tag =>
    (tag.status === 1 || props.tagIds.includes(tag.id)) &&
    [tag.nameZh, tag.name, tag.slug].some(value => value?.toLowerCase().includes(term)))
})
const selectedTags = computed(() => props.tags.filter(tag => props.tagIds.includes(tag.id)))
const addTags = (ids: number[]) => {
  const next = [...new Set([...props.tagIds, ...ids])]
  if (next.length > props.limit) ElMessage.warning(t('productTags.limit', { limit: props.limit }))
  const selected = next.slice(0, props.limit)
  emit('update:tagIds', selected)
  return selected
}
const applyText = (text: string) => {
  if (unavailable.value) return
  const ids = matchPastedTags(text, props.tags)
  const selected = ids.length ? addTags(ids) : props.tagIds
  const unmatched = text.split(/[,，;；\n]+/).filter(value => {
    const matches = matchPastedTags(value, props.tags)
    return value.trim() && !matches.some(id => selected.includes(id))
  })
  pastedText.value = unmatched.join(', ')
  if (unmatched.length) ElMessage.warning(`${t('productTags.noMatch')}: ${unmatched.join(', ')}`)
}
const handlePaste = (event: ClipboardEvent) => {
  if (unavailable.value || (event.target instanceof HTMLInputElement && event.target.type === 'search')) return
  const text = event.clipboardData?.getData('text') || ''
  if (!text) return
  event.preventDefault()
  applyText(text)
}
const generate = () => {
  if (props.showGeneration && !props.disabled && !props.loading && !props.generating && props.canGenerate && !props.tagIds.length) emit('generate')
}

const handleChange = (next: number[]) => {
  if (props.disabled || props.loading || props.generating) return
  const result = limitTagSelection(props.tagIds, next, props.limit)
  emit('update:tagIds', result.ids)
  if (result.exceeded) {
    ElMessage.warning(t('productTags.limit', { limit: props.limit }))
  }
}
</script>

<template>
  <el-form-item :label="t('productTags.label')" prop="tagIds">
    <div class="selection-panel" :aria-busy="loading || generating">
      <div class="selection-toolbar">
        <div class="selection-summary">
          <span v-for="tag in selectedTags" :key="tag.id" class="selection-pill">{{ tag.nameZh || tag.name }}</span>
          <span v-if="!tagIds.length" class="selection-muted">{{ t(loading ? 'common.loading' : 'productTags.placeholder') }}</span>
        </div>
        <span class="selection-count" aria-live="polite">{{ tagIds.length }} / {{ limit }}</span>
        <button type="button" class="selection-action" :aria-expanded="editing" @click="query = ''; editing = !editing">{{ t(editing ? 'common.done' : 'common.edit') }}</button>
      </div>
      <div v-if="editing" @paste.capture="handlePaste">
        <div class="selection-toolbar selection-edit-toolbar">
          <p class="selection-hint">{{ t('productTags.tip', { limit }) }}</p>
          <button type="button" class="selection-action" data-testid="clear-tags" :disabled="unavailable || !tagIds.length" @click="handleChange([])">{{ t('common.clearAll') }}</button>
          <button v-if="showGeneration" type="button" class="selection-action" data-testid="generate-tags" :disabled="unavailable || !canGenerate || tagIds.length > 0" @click="generate">{{ t(generating ? 'productTags.generating' : 'productTags.generate') }}</button>
        </div>
        <input v-model="query" type="search" class="selection-search" :placeholder="t('common.search')"
          :aria-label="[t('productTags.label'), t('common.search')].join(' ')" @keydown.enter.prevent />
        <div class="selection-grid" role="group" :aria-label="t('productTags.label')">
          <button v-for="tag in visibleTags" :key="tag.id" type="button" class="selection-option"
            :class="{ 'is-selected': tagIds.includes(tag.id) }" :aria-pressed="tagIds.includes(tag.id)"
            :disabled="unavailable || (!tagIds.includes(tag.id) && tagIds.length >= limit)"
            @click="handleChange(tagIds.includes(tag.id) ? tagIds.filter(id => id !== tag.id) : [...tagIds, tag.id])">
            <span>{{ tag.nameZh || tag.name }} <small v-if="tag.displayEnabled">{{ t('category.categories') }}</small></span>
            <span class="selection-check" aria-hidden="true">{{ tagIds.includes(tag.id) ? '✓' : '' }}</span>
          </button>
        </div>
        <p v-if="!visibleTags.length" class="selection-hint" role="status">{{ t(loading ? 'common.loading' : 'common.noData') }}</p>
        <input v-model="pastedText" class="selection-paste" type="text" :placeholder="t('productTags.bulkPlaceholder')" :aria-label="t('productTags.bulkPlaceholder')" :disabled="unavailable" @keydown.enter.prevent="applyText(pastedText)" />
        <p v-if="showGeneration" class="selection-hint">{{ t('productTags.generateWhenEmpty') }}</p>
      </div>
      <p v-if="showGeneration && ['failed', 'processing', 'unavailable'].includes(generationStatus)" class="selection-hint" role="status">{{ t(`productTags.generation.${generationStatus}`) }}</p>
    </div>
  </el-form-item>
</template>

<style scoped src="./selectionPanel.css"></style>
