<template>
  <div class="category-selector">
    <el-form-item :label="t('category.categories')" prop="categoryIds">
      <div class="selection-panel" :aria-busy="loadingCategories">
        <div class="selection-toolbar">
          <div class="selection-summary">
            <span v-for="category in selectedCategories" :key="category.id" class="selection-pill">{{ categoryLabel(category) }}</span>
            <span v-if="!selectedCategories.length" class="selection-muted">{{ t(loadingCategories ? 'common.loading' : 'category.selectCategories') }}</span>
          </div>
          <span class="selection-count" aria-live="polite">{{ selectedCategories.length }} / {{ selectionLimit }}</span>
          <button type="button" class="selection-action" :aria-expanded="editing" @click="query = ''; editing = !editing">{{ t(editing ? 'common.done' : 'common.edit') }}</button>
        </div>
        <template v-if="editing">
          <p class="selection-hint">{{ t('category.tip') }} {{ t('category.limit', { limit: selectionLimit }) }}</p>
          <input v-model="query" type="search" class="selection-search" :placeholder="t('common.search')"
            :aria-label="[t('category.categories'), t('common.search')].join(' ')" @keydown.enter.prevent />
          <div class="selection-grid" role="group" :aria-label="t('category.categories')">
            <button v-for="category in filteredCategories" :key="category.id" type="button" class="selection-option"
              :class="{ 'is-selected': categoryIds.includes(category.id) }" :aria-pressed="categoryIds.includes(category.id)"
              :disabled="loadingCategories || (selectionLimit > 1 && !categoryIds.includes(category.id) && selectedCategories.length >= selectionLimit)"
              @click="toggleCategory(category.id)">
              <span>{{ categoryLabel(category) }}</span><span class="selection-check" aria-hidden="true">{{ categoryIds.includes(category.id) ? '✓' : '' }}</span>
            </button>
          </div>
          <p v-if="!filteredCategories.length" class="selection-hint" role="status">{{ t(loadingCategories ? 'common.loading' : availableCategories.length ? 'common.noData' : 'category.loadFailed') }}</p>
        </template>
      </div>
    </el-form-item>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import type { Category } from '@/types/api/category'
import { useI18n } from '@/i18n'

const { t } = useI18n()

const props = withDefaults(defineProps<{
  categoryIds: number[]
  categories: Category[]
  loadingCategories?: boolean
  categoryLimit?: number
}>(), {
  categoryIds: () => [],
  categories: () => [],
  loadingCategories: false,
  categoryLimit: 1
})

const emit = defineEmits<{
  (e: 'update:categoryIds', val: number[]): void
}>()

const selectionLimit = computed(() => props.categoryLimit)
const availableCategories = computed(() => props.categories.filter((category) => category.slug !== 'whole'))
const editing = ref(false)
const query = ref('')
const filteredCategories = computed(() => {
  const term = query.value.trim().toLowerCase()
  return availableCategories.value.filter(category =>
    [category.name, category.slug].some(value => value?.toLowerCase().includes(term)))
})
const selectedCategories = computed(() => availableCategories.value.filter(category => props.categoryIds.includes(category.id)))
const categoryLabel = (category: Category) => category.isActive === 0 ? `${category.name} (${t('category.inactive')})` : category.name
const toggleCategory = (id: number) => {
  if (props.loadingCategories) return
  const ids = selectedCategories.value.map(category => category.id)
  if (selectionLimit.value === 1) emit('update:categoryIds', props.categoryIds.length === 1 && props.categoryIds[0] === id ? [] : [id])
  else if (ids.includes(id)) emit('update:categoryIds', ids.filter(value => value !== id))
  else if (ids.length < selectionLimit.value) emit('update:categoryIds', [...ids, id])
}
</script>

<style scoped src="./selectionPanel.css"></style>
