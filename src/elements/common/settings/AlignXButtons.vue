<template>
  <div class="align-buttons">
    <button
      v-for="opt in options"
      :key="opt.value"
      type="button"
      :class="{ active: modelValue === opt.value }"
      :title="opt.label"
      @click="$emit('update:modelValue', opt.value)"
    >
      <AlignLeft v-if="opt.icon === 'mdi:format-align-left'" :size="16" />
      <AlignCenter v-else-if="opt.icon === 'mdi:format-align-center'" :size="16" />
      <AlignRight v-else-if="opt.icon === 'mdi:format-align-right'" :size="16" />
      <Icon v-else-if="opt.icon" :icon="opt.icon" />
      <span v-else>{{ opt.label }}</span>
    </button>
  </div>
</template>

<script setup lang="ts">
import { AlignLeft, AlignCenter, AlignRight } from 'lucide-vue-next'

type AlignOption = {
  label: string
  value: string
  icon?: string
}

defineProps<{
  modelValue: string
  options: AlignOption[]
}>()

defineEmits<{(e: 'update:modelValue', value: string): void}>()
</script>

<style>
</style>
