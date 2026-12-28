<template>
  <el-dialog v-model="visible" :title="copy.title" :width="!method ? '660px' : method === 'blank' ? '500px' : fromTemplate ? '1096px' : '920px'" top="6vh" class="create-project-dialog" :class="{ 'template-dialog': fromTemplate }" append-to-body :close-on-click-modal="false" :close-on-press-escape="canClose" :show-close="canClose" @closed="cancel">
    <template #header>
      <button v-if="method && !locked" class="back" type="button" @click="chooseMethod(null)">← {{ copy.title }}</button>
      <h2>{{ selectedMethod?.title || copy.title }}</h2>
      <p class="subtitle">{{ fromTemplate ? (isChinese ? '选择一个表盘模板，创建可自由编辑的副本。' : 'Choose a watch face to create an editable copy.') : selectedMethod?.hint || (isChinese ? '选择一种方式，开始设计 Garmin 表盘。' : 'Choose how to start your Garmin watch face.') }}</p>
    </template>
    <div v-if="!method" class="methods">
      <button v-for="item in methods" :key="item.id" type="button" :data-method="item.id" @click="chooseMethod(item.id)">
        <svg viewBox="0 0 40 40" width="40" height="40" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <circle cx="20" cy="20" r="18" :stroke-dasharray="item.id === 'blank' ? '3 4' : undefined" />
          <path :d="item.path" />
        </svg>
        <strong>{{ item.title }}</strong><span>{{ item.hint }}</span>
      </button>
    </div>
    <div v-else class="project-columns" :class="{ single: method === 'blank' }">
      <ProjectTemplates v-if="fromTemplate" v-model="templateUid" v-model:starter="wrtFile"
        :disabled="locked" :zh="isChinese" @select="suggestName" />
      <section class="project-settings">
        <div class="section-label">{{ copy.settings }}</div>
        <label class="field-label" for="new-project-name">{{ copy.name }}</label>
        <el-input id="new-project-name" v-model="form.name" :disabled="locked" maxlength="50" @input="nameEdited = true" />
        <p v-if="method === 'template'" class="hint">{{ isChinese ? '副本保留模板的图层、素材和语言。' : 'The copy keeps the original layers, assets and language.' }}</p>
        <template v-else>
        <label class="field-label language-label">{{ copy.language }}</label>
        <el-radio-group v-model="form.appLanguage" :disabled="locked" class="language-options">
          <el-radio-button value="eng">English</el-radio-button><el-radio-button value="zhs">中文</el-radio-button>
        </el-radio-group>
        <p class="hint">{{ copy.languageHint }}</p>
        </template>
        <div class="sharing-settings">
          <strong v-if="fromTemplate" class="sharing-title">{{ isChinese ? '分享设置' : 'Sharing settings' }}</strong>
          <div class="setting-row"><div><strong>{{ copy.public }}</strong><p class="hint">{{ copy.publicHint }}</p></div><el-switch v-model="form.publiclyVisible" @update:model-value="onVisibilityChange" :disabled="locked" :aria-label="copy.public" /></div>
          <div class="setting-row"><div><strong>{{ copy.remix }}</strong><p class="hint">{{ copy.remixHint }}</p></div><el-switch v-model="form.allowRemix" :disabled="locked || (fromTemplate && !form.publiclyVisible)" :aria-label="copy.remix" /></div>
          <p class="hint">{{ copy.editLater }}</p>
        </div>
      </section>
      <section v-if="method === 'import' || method === 'ai'" class="creation-settings">
        <FileDropZone v-if="method === 'import'" class="native-import" :disabled="busy || retrying">
          <h3>{{ isChinese ? '导入已有设计' : 'Import a design' }}</h3>
          <p class="hint">{{ isChinese ? '选择 .wrt 文件，恢复表盘设计、字体和素材。' : 'Select a .wrt file to restore the design, fonts and assets.' }}</p>
          <el-button :disabled="busy || retrying" @click="wrtInput?.click()">{{ wrtFile ? (isChinese ? '重新选择 .wrt' : 'Choose another .wrt') : (isChinese ? '选择 .wrt 文件' : 'Choose .wrt file') }}</el-button>
          <input ref="wrtInput" type="file" accept=".wrt" hidden :disabled="busy || retrying" @change="selectWrt" />
          <p v-if="wrtFile" class="hint wrt-filename">{{ wrtFile.name }}</p>
          <el-button v-if="wrtFile && !created" text :disabled="locked" @click="wrtFile = undefined">{{ isChinese ? '移除' : 'Remove' }}</el-button>
        </FileDropZone>
        <a v-if="method === 'import'" class="codex-guide" href="/wiki#codex" target="_blank" rel="noopener noreferrer">
          {{ isChinese ? '用 Codex 制作表盘 · 教程与示例 ↗' : 'Codex watch face guide & sample (中文) ↗' }}
        </a>
        <AiWatchfaceDialog v-if="visible && form.useAi" ref="ai" embedded :model-value="true" project-id="new-project" :width="width" :height="height" :canvas-version="canvasVersion" :import-file="completeImport" @update:model-value="closeAi" />
      </section>
    </div>
    <p v-if="validation || error" class="validation" role="alert">{{ validation || error }}</p>
    <template #footer>
      <div class="project-footer">
        <p class="hint"><svg v-if="fromTemplate" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M12 3l8 3v6q0 6-8 10-8-4-8-10V6zM8.5 12l2.5 2.5 5-5"/></svg>
          {{ footerHint }}</p>
        <div>
          <el-button :disabled="!canClose" @click="close">{{ created ? copy.continueEditing : copy.cancel }}</el-button>
          <el-button v-if="method" type="primary" :loading="busy" :disabled="!canSubmit" @click="submit"><svg v-if="fromTemplate && !busy && !retrying && !created" width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>{{ submitText }}</el-button>
        </div>
      </div>
    </template>
  </el-dialog>
</template>
<script setup lang="ts">
import FileDropZone from '@/components/common/FileDropZone.vue'
import ProjectTemplates from './ProjectTemplates.vue'
import { computed, onBeforeUnmount, reactive, ref } from 'vue'
import { customAlphabet } from 'nanoid'
import { useI18n } from '@/i18n'
import AiWatchfaceDialog from './AiWatchfaceDialog.vue'
import type { NewProjectOptions } from './useEditorEntry'
const props = defineProps<{ error?: string; width: number; height: number; canvasVersion: () => number; importFile: (file: File, automatic: boolean, projectId: string, revision: number) => Promise<boolean> }>()
const emit = defineEmits<{ (event: 'retry'): void; (event: 'cancel'): void }>()
const retrying = ref(false)
const wrtInput = ref<HTMLInputElement>()
const wrtFile = ref<File>()
const importingWrt = ref(false)
function selectWrt(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file || busy.value || retrying.value) return
  if (!/\.wrt$/i.test(file.name)) {
    validation.value = isChinese.value ? '请选择 .wrt 文件。' : 'Please select a .wrt file.'
    return
  }
  validation.value = ''
  wrtFile.value = file
}
async function importSelectedWrt() {
  if (!wrtFile.value || importingWrt.value) return
  importingWrt.value = true
  validation.value = ''
  try {
    if (await props.importFile(wrtFile.value, true, 'new-project', props.canvasVersion())) visible.value = false
    else validation.value = isChinese.value ? '导入失败，请检查 WRT 文件后重试。' : 'Import failed. Check the WRT file and try again.'
  } catch {
    validation.value = isChinese.value ? '导入失败，请检查 WRT 文件后重试。' : 'Import failed. Check the WRT file and try again.'
  } finally { importingWrt.value = false }
}
const isChinese = computed(() => String(locale.value).startsWith('zh'))
const { locale } = useI18n()
const copy = computed(() => String(locale.value).startsWith('zh') ? {
  title: '新建项目', settings: '项目设置', name: '应用名称', language: '应用语言', languageHint: '用于表盘内容，与 Studio 界面语言无关。', public: '对外公开', publicHint: '展示在发现页，让其他人看到你的作品。', remix: '允许他人复制', remixHint: '公开后，其他人可以复制并编辑自己的版本。', editLater: '创建后仍可修改名称和分享设置。', ai: '使用 AI 生成', aiHint: '描述你的想法，生成可继续编辑的表盘。', blankFooter: '创建空白项目，直接进入编辑器。', aiFooter: '生成完成后，进入编辑器继续设计。', createdHint: '项目已创建。可继续生成，或进入编辑器。', continueEditing: '进入编辑器', cancel: '取消', create: '创建项目', createAi: '创建并生成', generate: '生成 / 重试', required: '请填写应用名称。',
} : {
  title: 'New project', settings: 'PROJECT SETTINGS', name: 'Application name', language: 'Application language', languageHint: 'Used for watch face content, independently of the Studio interface.', public: 'Publicly visible', publicHint: 'Show your work on Faces for others to discover.', remix: 'Allow others to copy', remixHint: 'When public, others can copy and edit their own version.', editLater: 'You can change the name and sharing settings later.', ai: 'Create with AI', aiHint: 'Describe your idea to generate an editable watch face.', blankFooter: 'Create a blank project and open the editor.', aiFooter: 'Continue in the editor once generation finishes.', createdHint: 'Project created. Generate a design or continue editing.', continueEditing: 'Continue editing', cancel: 'Cancel', create: 'Create project', createAi: 'Create and generate', generate: 'Generate / Retry', required: 'Enter an application name.',
})
const suffix = customAlphabet('ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz', 6)
const form = reactive<NewProjectOptions>({ name: '', appLanguage: 'eng', publiclyVisible: true, allowRemix: false, useAi: false })
type Method = 'template' | 'ai' | 'blank' | 'import'
const method = ref<Method | null>(null)
const templateUid = ref('')
const fromTemplate = computed(() => method.value === 'template')
const nameEdited = ref(false)
let initialName = ''
function suggestName(name: string) {
  if (nameEdited.value) return
  const ending = isChinese.value ? ' 副本' : ' Copy'
  form.name = name.trim().slice(0, 50 - ending.length).replace(/[\uD800-\uDBFF]$/, '') + ending
}
function onVisibilityChange() {
  if (fromTemplate.value && !form.publiclyVisible) form.allowRemix = false
}
const methods = computed(() => [
  { id: 'template', title: isChinese.value ? '从模板开始' : 'Use a template', hint: isChinese.value ? '复制一个现有表盘，自由修改。' : 'Customize a copy of an existing face.', path: 'M20 6v3m14 11h-3M20 34v-3M6 20h3m4-5 7 5 7-9' },
  { id: 'ai', title: copy.value.ai, hint: copy.value.aiHint, path: 'M18 10q1 10 10 11-9 1-10 10-1-9-10-10 9-1 10-11ZM27 8v7m-3.5-3.5h7' },
  { id: 'blank', title: isChinese.value ? '空白画布' : 'Blank canvas', hint: copy.value.blankFooter, path: 'M20 11v18M11 20h18' },
  { id: 'import', title: isChinese.value ? '导入 WRT' : 'Import WRT', hint: isChinese.value ? '从 .wrt 文件恢复设计和资源。' : 'Restore a design and assets from a .wrt file.', path: 'M20 26V10m-6 6 6-6 6 6M10 23v5h20v-5' }
] as const)
const selectedMethod = computed(() => methods.value.find(item => item.id === method.value))
function chooseMethod(next: Method | null) {
  if (fromTemplate.value && !nameEdited.value) form.name = initialName
  method.value = next
  onVisibilityChange()
  form.useAi = next === 'ai'
  wrtFile.value = undefined
  templateUid.value = ''
  validation.value = ''
}
const footerHint = computed(() => {
  if (method.value === 'ai') return created.value ? copy.value.createdHint : copy.value.aiFooter
  if (method.value === 'template') return isChinese.value ? '创建副本不会修改原表盘' : 'The original watch face stays unchanged.'
  return ''
})
const submitText = computed(() => {
  if (retrying.value) return isChinese.value ? '重试' : 'Retry'
  if (method.value === 'import' || (created.value && wrtFile.value)) return created.value ? (isChinese.value ? '重试导入' : 'Retry import') : (isChinese.value ? '创建并导入' : 'Create and import')
  if (method.value === 'template') return isChinese.value ? '创建副本' : 'Create copy'
  if (method.value === 'ai') return created.value ? copy.value.generate : copy.value.createAi
  return copy.value.create
})
const visible = ref(false)
const creating = ref(false)
const created = ref(false)
const validation = ref('')
const ai = ref<InstanceType<typeof AiWatchfaceDialog>>()
const busy = computed(() => importingWrt.value || creating.value || !!ai.value?.submitting || !!ai.value?.pending || !!ai.value?.importing)
const canClose = computed(() => !importingWrt.value && !creating.value && !ai.value?.submitting && !ai.value?.importing)
const locked = computed(() => importingWrt.value || creating.value || created.value || retrying.value)
const canSubmit = computed(() => !busy.value && !!method.value && !!form.name.trim()
  && (method.value !== 'import' || !!wrtFile.value)
  && (method.value !== 'template' || !!templateUid.value || !!wrtFile.value)
  && (!form.useAi || !!ai.value?.canGenerate))
let resolveChoice: ((value: NewProjectOptions | null) => void) | undefined
function show(): Promise<NewProjectOptions | null> {
  resolveChoice?.(null)
  initialName = `App${suffix()}`
  nameEdited.value = false
  Object.assign(form, { name: initialName, appLanguage: 'eng', publiclyVisible: true, allowRemix: false, useAi: false })
  chooseMethod(null); importingWrt.value = false
  created.value = false; creating.value = false; retrying.value = false; validation.value = ''; visible.value = true
  return new Promise(resolve => { resolveChoice = resolve })
}
function cancel() {
  resolveChoice?.(null)
  resolveChoice = undefined
  if (retrying.value) {
    retrying.value = false
    emit('cancel')
  }
}
function close() {
  if (canClose.value) { visible.value = false; cancel() }
}
function closeAi(value: boolean) { if (!value && created.value) visible.value = false }
async function submit() {
  if (!form.name.trim()) { validation.value = copy.value.required; return }
  if (!canSubmit.value) return
  if (retrying.value) { creating.value = true; emit('retry'); return }
  if (created.value) { if (wrtFile.value) await importSelectedWrt(); else await ai.value?.generate(); return }
  creating.value = true
  resolveChoice?.({ ...form, appLanguage: method.value === 'template' && wrtFile.value ? 'eng' : form.appLanguage, name: form.name.trim(), ...(templateUid.value ? { templateUid: templateUid.value } : {}) }); resolveChoice = undefined
}
async function initialized() {
  creating.value = false; created.value = true; retrying.value = false
  if (wrtFile.value) await importSelectedWrt()
  else if (form.useAi) await ai.value?.generate()
  else visible.value = false
}
async function completeImport(file: File, automatic: boolean, projectId: string, revision: number) {
  if (!created.value) return false
  return props.importFile(file, automatic, projectId, revision)
}
function failed() { creating.value = false; retrying.value = true }
onBeforeUnmount(() => resolveChoice?.(null))
defineExpose({ show, initialized, failed })
</script>
<style scoped>
.wrt-filename { overflow-wrap: anywhere; }
.codex-guide { display: inline-block; margin-top: 10px; color: var(--el-color-primary); font-size: 13px; }
.native-import :deep(.el-button) { margin-top: 12px; }
.methods { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.methods button { text-align: left; display: grid; align-content: start; gap: 7px; background: var(--studio-surface-soft); color: var(--studio-text); padding: 20px; border: 1px solid var(--studio-border); border-radius: 12px; cursor: pointer; font: inherit; }
.methods button:hover, .methods button:focus-visible { border-color: var(--studio-primary); background: var(--el-color-primary-light-9); }
.methods svg { color: var(--studio-primary); margin-bottom: 8px; }
.methods strong { font-size: 16px; }
.methods span { font-size: 13px; line-height: 1.5; color: var(--studio-text-muted); }
.back { background: none; border: none; cursor: pointer; font: inherit; padding: 0; color: var(--studio-primary); margin-bottom: 14px; }
.project-columns.single { grid-template-columns: 1fr; }
@media (max-width: 520px) {
  .methods { grid-template-columns: 1fr; }
  .methods button { grid-template-columns: 42px 1fr; column-gap: 14px; padding: 14px; }
  .methods svg { grid-row: span 2; margin: auto; }
}
h2 { margin: 0 0 8px; font-size: 23px; color: var(--el-text-color-primary); }
.subtitle { margin: 0; font-size: 13px; color: var(--el-text-color-secondary); }
.project-columns { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; }
.project-settings, .creation-settings { min-width: 0; }
.creation-settings { background: var(--studio-surface-soft); padding: 16px; border-radius: 10px; }
.section-label { color: var(--el-text-color-secondary); font-size: 11px; letter-spacing: 1.4px; margin-bottom: 22px; }
.field-label { display: block; font-size: 13px; font-weight: 600; margin-bottom: 10px; }
.language-label { margin-top: 23px; }
.language-options { display: flex; }
.language-options :deep(.el-radio-button) { flex: 1; }
.language-options :deep(.el-radio-button__inner) { width: 100%; }
.hint { color: var(--el-text-color-secondary); font-size: 12px; line-height: 1.6; margin: 7px 0 0; }
.sharing-settings { border-top: 1px solid var(--el-border-color-lighter); padding-top: 24px; margin-top: 26px; }
.setting-row { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-bottom: 22px; }
.setting-row strong { font-size: 13px; font-weight: 600; }
.setting-row :deep(.el-switch) { flex-shrink: 0; }

.project-footer { display: flex; align-items: center; justify-content: space-between; gap: 16px; text-align: left; }
.project-footer > div { flex-shrink: 0; }
.validation { color: var(--el-color-danger); }
@media(max-width: 740px) { .project-columns { grid-template-columns: 1fr; } .project-columns { gap: 14px; } .project-footer { flex-wrap: wrap; } .project-footer > div { margin-left: auto; } }
.template-dialog .project-columns { grid-template-columns: 60% 40%; gap: 0; }
.template-dialog .project-settings { padding: 28px 34px; background: var(--studio-surface-soft); border-left: 1px solid var(--studio-border); color: var(--studio-text); }
.template-dialog .section-label { font-size: 17px; font-weight: 600; color: inherit; letter-spacing: normal; margin-bottom: 25px; }
.template-dialog .field-label, .template-dialog .setting-row strong { font-size: 14px; }
.template-dialog .setting-row strong { font-weight: 500; }
.template-dialog .hint, .template-dialog .subtitle { color: var(--studio-text-muted); font-size: 13px; }
.template-dialog .subtitle { font-size: 14px; }
.template-dialog h2 { font-size: 26px; line-height: 1.35; }
.template-dialog .back { font-size: 13px; margin-bottom: 12px; }
.template-dialog :deep(.el-input__wrapper) { min-height: 44px; border-radius: 9px; padding: 0 13px; font-size: 15px; }
.template-dialog .sharing-title { display: block; margin-bottom: 20px; }
.template-dialog .setting-row:has(.is-disabled) { opacity: .65; }
.template-dialog .project-footer .hint { margin: 0; display: flex; align-items: center; gap: 8px; }
.template-dialog .project-footer :deep(.el-button) { height: 44px; padding: 0 22px; border-radius: 10px; font-weight: 600; }
.template-dialog .project-footer :deep(.el-button svg) { margin-right: 7px; }
.template-dialog .validation { padding: 0 24px; }
@media(max-width: 840px) {
  .template-dialog .project-columns { grid-template-columns: 1fr; }
  .template-dialog .project-settings { border: 0; border-top: 1px solid var(--studio-border); padding: 20px; }
}
</style>
<style>.el-dialog.create-project-dialog { max-width: calc(100vw - 24px); border-radius: 14px; }
.el-dialog.template-dialog { padding: 0; border-radius: 22px; overflow: hidden; margin-block: max(12px, (100vh - 710px) / 2); }
.template-dialog > .el-dialog__header { padding: 24px 68px 25px 34px; }
.template-dialog > .el-dialog__header .el-dialog__headerbtn { top: 24px; right: 34px; width: 34px; height: 34px; background: var(--studio-surface-soft); border-radius: 50%; }
.template-dialog > .el-dialog__body { padding: 0; }
.template-dialog > .el-dialog__footer { padding: 19px 34px; }
@media(max-width: 840px) {
  .template-dialog > .el-dialog__header { padding: 18px 60px 18px 20px; }
  .template-dialog > .el-dialog__header .el-dialog__headerbtn { top: 16px; right: 16px; }
  .template-dialog > .el-dialog__footer { padding: 16px 20px; }
}
</style>
