<script setup lang="ts">
import { computed, ref } from 'vue'
import { complicationGroups, systemComplications, type ComplicationFamily, type SystemComplicationID } from './systemComplications'
import ComplicationBadge from './ComplicationBadge.vue'
const props = defineProps<{ family?: ComplicationFamily; label: string; selected: string; options: SystemComplicationID[]; custom?: boolean; original?: boolean; disabled?: boolean }>()
const emit = defineEmits<{ (e: 'choose', value: SystemComplicationID | 'custom' | 'off' | 'original'): void }>()
const query = ref(''),
  rail = ref<HTMLElement>()
const groups = computed(() =>
  complicationGroups
    .map((name) => ({
      name,
      items: systemComplications.filter((item) => props.options.includes(item.id) && item.group === name && `${item.name} ${item.id}`.toLowerCase().includes(query.value.trim().toLowerCase()))
    }))
    .filter((group) => group.items.length)
)
</script>
<template>
  <section class="complication-picker" aria-label="复杂功能组件库">
    <div class="toolbar">
      <strong>
        官方 Complications
        <small>应用到 {{ label }}</small>
      </strong>
      <label>
        搜索
        <input v-model="query" aria-label="搜索组件" placeholder="名称或英文关键词" />
      </label>
      <button aria-label="向左浏览组件" @click="rail?.scrollBy({ left: -350, behavior: 'smooth' })">‹</button>
      <button aria-label="向右浏览组件" @click="rail?.scrollBy({ left: 350, behavior: 'smooth' })">›</button>
    </div>
    <div ref="rail" class="rail" tabindex="0" aria-label="横向浏览组件">
      <div v-if="custom || original" class="group">
        <h3>{{ original ? '原始配置' : '自定义' }}</h3>
        <button :disabled="disabled" :aria-pressed="selected === (original ? 'original' : 'custom')" @click="emit('choose', original ? 'original' : 'custom')">
          <ComplicationBadge mode="custom" />
          <span>{{ original ? '保留原始' : 'Wristo' }}</span>
        </button>
      </div>
      <div class="group">
        <h3>关闭</h3>
        <button :disabled="disabled" :aria-pressed="selected === 'off'" aria-label="关闭复杂功能" @click="emit('choose', 'off')">
          <ComplicationBadge mode="off" />
          <span>Off</span>
        </button>
      </div>
      <div v-for="group in groups" :key="group.name" class="group">
        <h3>{{ group.name }}</h3>
        <div class="items">
          <button
            v-for="item in group.items"
            :key="item.id"
            :disabled="disabled"
            :aria-pressed="selected === item.id"
            :aria-label="`选择${item.name}`"
            :title="item.note"
            @click="emit('choose', item.id)">
            <ComplicationBadge :item="item" :family="family" />
            <span>{{ item.name }}</span>
          </button>
        </div>
      </div>
      <p v-if="!groups.length" role="status">{{ query ? '没有匹配的系统组件' : '此位置暂无已确认的官方组件' }}</p>
    </div>
    <p class="note">仅显示适用于此位置的选项。预览为示例数据；系统外观和数据以 Apple Watch 为准。</p>
  </section>
</template>
<style scoped>
.complication-picker {
  background: #44474d;
  color: #fff;
  padding: 16px 20px 10px;
  min-width: 0;
}
.toolbar {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}
.toolbar strong {
  margin-right: auto;
}
.toolbar small {
  font-weight: 400;
  margin-left: 12px;
  color: #d6d8dd;
}
.toolbar input {
  background: #303238;
  color: white;
  border: 1px solid #85888f;
  border-radius: 6px;
  padding: 7px;
}
.toolbar > button {
  background: #303238;
  border: 1px solid #85888f;
  color: white;
  border-radius: 6px;
  width: 32px;
  height: 32px;
}
.rail {
  display: flex;
  gap: 22px;
  overflow-x: auto;
  padding: 12px 0;
}
.group {
  flex: none;
  border-right: 1px solid #71747a;
  padding-right: 22px;
}
.group:last-child {
  border-right: 0;
}
h3 {
  font-size: 13px;
  margin: 0 0 10px;
}
.items {
  display: flex;
  gap: 8px;
}
.group button {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 7px;
  width: 92px;
  padding: 6px;
  border: 2px solid transparent;
  border-radius: 10px;
  background: transparent;
  color: inherit;
  cursor: pointer;
}
.group button[aria-pressed='true'] {
  background: #255469;
  border-color: #44c8f5;
}
button:focus-visible {
  outline: 2px solid #65d9ff;
  outline-offset: 2px;
}
button:disabled {
  opacity: 0.45;
  cursor: default;
}
.group span {
  font-size: 12px;
}
.note {
  font-size: 12px;
  color: #d3d6dc;
  margin: 0;
}
</style>
