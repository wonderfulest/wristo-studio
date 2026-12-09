<template>
  <div class="category-selector">
    <el-form-item :label="t('category.categories')" prop="categoryIds">
      <el-select
        v-model="localCategoryIds"
        multiple
        filterable
        :placeholder="t('category.selectCategories')"
        :loading="loadingCategories"
        style="width: 100%"
        :multiple-limit="selectionLimit"
      >
        <el-option
          v-for="category in filteredCategories"
          :key="category.id"
          :label="category.isActive === 0 ? `${category.name} (${t('category.inactive')})` : category.name"
          :value="category.id"
        />
      </el-select>
      <div class="form-tip">
        {{ t('category.tip') }} {{ t('category.limit', { limit: selectionLimit }) }}
      </div>
    </el-form-item>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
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
  categoryLimit: 3
})

const emit = defineEmits<{
  (e: 'update:categoryIds', val: number[]): void
}>()

const selectionLimit = computed(() => props.categoryLimit)
const filteredCategories = computed(() => props.categories.filter((category) => category.slug !== 'whole'))
const localCategoryIds = computed({
  get: () => filteredCategories.value
    .filter((category) => props.categoryIds.includes(category.id))
    .map((category) => category.id),
  set: (ids: number[]) => emit('update:categoryIds', ids),
})
</script>

<style scoped>
.form-tip {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}
</style>
