<template>
  <el-button class="set-button" plain type="primary" @click="open">{{ t('timeHands.set') }}</el-button>
  <el-dialog v-model="visible" append-to-body width="min(640px, 94vw)" :title="t('timeHands.set')">
    <el-alert v-if="!ready" :closable="false" :title="t('timeHands.unique')" />
    <template v-else>
      <div class="hands">
        <div v-for="(role, i) in roles" :key="role">
          <strong>{{ t('visualTheme.' + role) }}</strong>
          <AssetPicker :asset-type="assetTypes[i]" :selected-url="draft[i]?.imageUrl"
            :selected-asset-id="draft[i]?.assetId ?? undefined"
            :on-select="select(i)" :on-upload="select(i)" />
        </div>
      </div>
      <el-button @click="projects = true">{{ t('timeHands.copyFromWatchFace') }}</el-button>
      <el-button :disabled="!complete || !user.userInfo?.id" @click="save">{{ t('timeHands.saveSet') }}</el-button>
      <p>{{ t('timeHands.local') }}</p>
      <div class="sets">
        <div v-for="(set, index) in sets" :key="JSON.stringify(set)">
          <button type="button" :class="{active: JSON.stringify(set) === JSON.stringify(complete)}"
            @click="draft = set.map(item => ({ ...item }))">
            <img v-for="item in set" :key="item.eleType" :src="item.imageUrl" :alt="t('visualTheme.' + item.eleType)" />
          </button>
          <el-popconfirm :title="t('timeHands.remove')" @confirm="store(sets.filter((_, i) => i !== index))">
            <template #reference><el-button link>{{ t('common.delete') }}</el-button></template>
          </el-popconfirm>
        </div>
      </div>
    </template>
    <template #footer>
      <el-button @click="visible = false">{{ t('common.cancel') }}</el-button>
      <el-button type="primary" :disabled="!ready || !complete" :loading="busy" @click="apply">{{ t('timeHands.apply') }}</el-button>
    </template>
  </el-dialog>
  <TimeHandsDialog v-if="projects" v-model="projects" replace @confirm="copy" />
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { ElMessage } from 'element-plus'
import AssetPicker from '@/components/asset-picker/index.vue'
import { useI18n } from '@/i18n'
import { useUserStore } from '@/stores/user'
import { useHistoryStore } from '@/stores/historyStore'
import { useElementDataStore } from '@/stores/elementDataStore'
import { useCanvasStore } from '@/stores/canvasStore'
import type { FabricElement } from '@/types/element'
import { updateElement } from '@/engine/managers/elementManager'
import type { HandElementConfig } from '@/types/elements'
import type { AnalogAssetVO } from '@/types/api/analog-asset'
import TimeHandsDialog, { type TimeHandsDialogSelection } from './TimeHandsDialog.vue'
import { roles, uniqueHands, handSet, type HandSet } from './handSet'

const { t } = useI18n()
const canvasStore = useCanvasStore()
const history = useHistoryStore()
const data = useElementDataStore()
const user = useUserStore()
const visible = ref(false)
const busy = ref(false)
const projects = ref(false)
const assetTypes = ['hour', 'minute', 'second'] as const
const targets = computed(() => uniqueHands(data.elements))
const ready = computed(() => targets.value.every(Boolean))
const draft = ref<HandSet>([])
const complete = computed(() => handSet(draft.value))
const sets = ref<HandSet[]>([])
const key = () => 'wristo:handSets:' + user.userInfo?.id

function open() {
  draft.value = targets.value.map((target, i) => {
    const config = target?.config as HandElementConfig | undefined
    return { eleType: roles[i], imageUrl: config?.imageUrl || '', assetId: config?.assetId ?? null }
  })
  visible.value = true
  sets.value = []
  try {
    sets.value = JSON.parse(localStorage.getItem(key()) || '[]').map(handSet).filter(Boolean)
  } catch { ElMessage.error(t('timeHands.storageError')) }
}

function store(next: HandSet[]) {
  try {
    localStorage.setItem(key(), JSON.stringify(next))
    sets.value = next
  } catch { ElMessage.error(t('timeHands.storageError')) }
}

function save() {
  const set = complete.value
  if (set) store([set, ...sets.value.filter(item => JSON.stringify(item) !== JSON.stringify(set))])
}

const select = (i: number) => (url: string, asset: AnalogAssetVO) => {
  draft.value[i] = { eleType: roles[i], imageUrl: asset.file?.url || url, assetId: asset.id }
}

function copy(selection: TimeHandsDialogSelection) {
  if (selection.mode !== 'copy') return
  const set = handSet(selection.elements as HandElementConfig[])
  if (set) draft.value = set
  else ElMessage.warning(t('timeHands.loadGroupFailed'))
}

async function apply() {
  const set = complete.value
  if (!set || !ready.value || busy.value) return
  busy.value = true
  try {
    const objects = (canvasStore.canvas?.getObjects() || []) as FabricElement[]
    const hands = targets.value.map(target => objects.find(obj => String(obj.id) === target?.id))
    await history.runAtomicMutation('time-hands:replace', async () => {
      for (const [i, hand] of hands.entries()) {
        if (!hand) throw new Error('Missing hand')
        const { imageUrl, assetId } = set[i]
        await updateElement(hand, { imageUrl, assetId })
      }
    })
    history.saveState('replace:timeHands')
    visible.value = false
  } catch (error) {
    console.error(error)
    ElMessage.error(t('timeHands.replaceError'))
  } finally { busy.value = false }
}
</script>

<style scoped>
.set-button { width: 100%; margin-bottom: 16px; }
.hands, .sets { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; margin-bottom: 16px; text-align: center; }
.hands strong { display: block; margin-bottom: 10px; }
.sets { max-height: 260px; overflow: auto; }
.sets button:first-child { display: flex; width: 100%; justify-content: space-evenly; background: #343840; border: 2px solid transparent; border-radius: 8px; cursor: pointer; padding: 10px; }
.sets button:first-child:hover, .sets button.active { border-color: var(--el-color-primary); }
.sets img { width: 30%; height: 76px; object-fit: contain; }
</style>
