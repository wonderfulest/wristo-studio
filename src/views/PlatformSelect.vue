<script setup lang="ts">
import { useI18n } from '@/i18n'
import { useRoute } from 'vue-router'
import { designsPath } from '@/stores/designPlatform'
const route = useRoute()
const { locale } = useI18n()
const platforms = ['garmin', 'apple'] as const
</script>
<template>
  <section>
    <h1>{{ locale.startsWith('zh') ? '选择你的设计平台' : 'Choose your design platform' }}</h1>
    <div class="choices">
      <RouterLink v-for="p in platforms" :key="p" :to="{ path: designsPath(p), query: route.query, hash: route.hash }">
        <span :class="p" aria-hidden="true">10:09</span>
        <strong>{{ p === 'apple' ? 'Apple Watch' : 'Garmin' }}</strong>
        <small v-if="p === 'apple'">{{ locale.startsWith('zh') ? '系统模板、照片与复杂功能' : 'Templates, photos and complications' }}</small>
        <small v-else>{{ locale.startsWith('zh') ? '自由布局、数据与动态元素' : 'Freeform layouts, data and animation' }}</small>
        <b>{{ locale.startsWith('zh') ? '进入我的设计' : 'My designs' }} →</b>
      </RouterLink>
    </div>
  </section>
</template>
<style scoped>
section {
  text-align: center;
  padding: clamp(32px, 12vh, 144px) 16px 24px;
}
h1 {
  font-size: clamp(24px, 4vw, 36px);
  margin: 0 0 36px;
}
.choices {
  display: flex;
  justify-content: center;
  gap: 20px;
  flex-wrap: wrap;
}
a {
  display: grid;
  justify-items: center;
  gap: 12px;
  width: min(320px, 100%);
  padding: 36px 12px;
  border: 1px solid var(--studio-border);
  background: var(--studio-surface-raised);
  border-radius: 20px;
  color: inherit;
  text-decoration: none;
}
a:hover,
a:focus-visible {
  border-color: var(--studio-primary);
}
span {
  display: grid;
  place-items: center;
  width: 110px;
  height: 110px;
  color: #9af2d9;
  background: radial-gradient(circle at 70% 90%, #215f5d, #10171b 70%);
  border-radius: 50%;
  box-shadow: 0 0 0 5px #343c40;
  font: bold 28px system-ui;
  margin: 8px 0 20px;
}
.apple {
  width: 94px;
  border-radius: 24px;
  color: #fee8c4;
  background: linear-gradient(35deg, #612f4d, #18152f);
}
strong {
  font-size: 22px;
}
small {
  color: var(--studio-text-muted);
}
b {
  color: var(--studio-primary);
  margin-top: 16px;
}
</style>
