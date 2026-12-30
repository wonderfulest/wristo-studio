<script setup lang="ts">
import { ref, watch } from 'vue'
import { randomAppName } from '../../utils/randomAppName'
import { useRoute, useRouter } from 'vue-router'
import { appleTemplates, type TemplateID } from './appleTemplates'
import { createDesign } from './modularDesign'
import AppleFacePreview from './AppleFacePreview.vue'
const route = useRoute()
const router = useRouter()
const cards = appleTemplates.map((template) => ({ template, design: createDesign(template.id) }))
const appName = ref('')
watch(() => route.query.name, (name) => {
  appName.value = (typeof name === 'string' && name.trim().slice(0, 40)) || randomAppName()
}, { immediate: true })

function selectTemplate(id: TemplateID) {
  const name = appName.value.trim()
  if (!name) return
  void router.push({ path: `/apple-watch/${id}`, query: { new: crypto.randomUUID(), name } })
}
</script>
<template>
  <main class="templates">
    <header>
      <p>WRISTO STUDIO / APPLE WATCH</p>
      <h1>选择系统表盘模板</h1>
      <p>从固定布局开始，编辑照片与复杂功能。</p>
      <label class="app-name">
        应用名称
        <input v-model="appName" maxlength="40" required placeholder="请填写应用名称" />
      </label>
    </header>
    <div class="filters">
      <span class="selected">Apple Watch</span>
      <span>系统模板 · {{ cards.length }} 款</span>
    </div>
    <section class="template-grid">
      <button v-for="{ template, design } in cards" :key="template.id" class="template-card" :disabled="!appName.trim()" @click="selectTemplate(template.id)">
        <div class="thumbnail"><AppleFacePreview :design="design" schematic /></div>
        <h2>{{ template.name }}</h2>
        <p>{{ template.description }}</p>
        <small>{{ template.compatibility }}</small>
        <span class="open">开始编辑 →</span>
      </button>
    </section>
    <p class="note">系统时间与布局由 watchOS 管理。预览为布局示意，安装兼容性以设备实测为准。</p>
  </main>
</template>
<style scoped>
.templates {
  min-height: 100%;
  box-sizing: border-box;
  padding: 48px 6vw;
  background: var(--studio-bg);
  color: var(--studio-text);
  font:
    14px -apple-system,
    BlinkMacSystemFont,
    sans-serif;
}
.app-name {
  display: grid;
  gap: 8px;
  max-width: 360px;
  font-weight: 600;
}
.app-name input {
  padding: 10px 12px;
  border: 1px solid var(--studio-border, #ccc);
  border-radius: 8px;
  background: var(--studio-bg);
  color: inherit;
  font-size: 15px;
}
.template-card:disabled {
  opacity: .55;
  cursor: not-allowed;
}
header p {
  color: var(--studio-text-muted);
  line-height: 1.7;
}
header p:first-child {
  font-size: 11px;
  letter-spacing: 2px;
}
h1 {
  font-size: 30px;
  margin: 18px 0;
}
.filters {
  display: flex;
  gap: 16px;
  border-top: 1px solid var(--studio-border);
  margin-top: 32px;
  padding: 24px 0;
}
.filters span {
  padding: 10px 20px;
  border-radius: 24px;
  background: var(--studio-surface-raised);
}
.filters .selected {
  background: #dceef4;
  color: #125b72;
}
.template-card {
  font: inherit;
  cursor: pointer;
  text-align: left;
  padding: 28px;
  width: 100%;
  border: 1px solid var(--studio-border);
  border-radius: 18px;
  background: var(--studio-surface-raised);
  color: inherit;
}
.template-card:hover {
  border-color: #1686a6;
  box-shadow: 0 6px 24px #125b7210;
}
.face {
  position: relative;
  width: 150px;
  height: 182px;
  border: 5px solid #747b80;
  border-radius: 30px;
  background: black;
  margin: 0 auto 26px;
}
.face strong {
  position: absolute;
  right: 12px;
  top: 20px;
  color: white;
  font-size: 28px;
  font-weight: 400;
}
.circle,
.bottom i {
  width: 33px;
  height: 33px;
  border: 1px dashed #858b90;
  border-radius: 50%;
  display: block;
}
.top {
  position: absolute;
  top: 21px;
  left: 12px;
}
.rectangle {
  position: absolute;
  top: 72px;
  left: 12px;
  width: 124px;
  height: 48px;
  border: 1px dashed #858b90;
  border-radius: 4px;
}
.bottom {
  position: absolute;
  bottom: 15px;
  left: 12px;
  right: 12px;
  display: flex;
  justify-content: space-between;
}
h2 {
  font-size: 21px;
  margin: 0 0 10px;
}
.template-card p,
.note {
  color: var(--studio-text-muted);
  line-height: 1.7;
}
.open {
  display: block;
  color: var(--studio-primary);
  margin-top: 20px;
  font-weight: 600;
}
.note {
  margin-top: 30px;
}
</style>

<style scoped>
.template-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
  gap: 24px;
}
.thumbnail {
  width: 154px;
  height: 184px;
  margin: 0 auto 26px;
  border: 4px solid #797979;
  border-radius: 26px;
  overflow: hidden;
  background: black;
}
.thumbnail :deep(.apple-face) {
  transform: scale(0.5);
  transform-origin: top left;
}
.template-card small {
  display: block;
  color: var(--studio-text-muted);
  min-height: 32px;
  line-height: 1.5;
}
</style>
