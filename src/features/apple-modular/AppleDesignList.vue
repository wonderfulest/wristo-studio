<script setup lang="ts">
import { useI18n } from '@/i18n'
import { computed, onMounted, onBeforeUnmount, ref, watch } from 'vue'
import { useUserStore } from '@/stores/user'
import { appleDesignApi, type ReviewProgress, type AppleDesignSummary } from './appleDesignApi'
import AppleLocalDesigns from './AppleLocalDesigns.vue'
import { appleTemplate } from './appleTemplates'
const { locale } = useI18n()
const zh = computed(() => locale.value.startsWith('zh'))
const user = useUserStore()
const rows = ref<AppleDesignSummary[]>([])
const page = ref(1)
const total = ref(0)
const search = ref('')
const busy = ref(false)
const error = ref('')
const reviews = ref<Record<string, ReviewProgress>>({})
const creator = computed(() => user.userInfo?.roles?.some(role => ['ROLE_DESIGNER', 'ROLE_ADMIN', 'ROLE_MERCHANT'].includes(role.roleCode)))
const labels = {
  draft: ['草稿', 'Draft'], pending: ['审核中', 'In review'], testing: ['设备验收中', 'Device review'],
  approved: ['审核通过，待上线', 'Approved'], rejected: ['已驳回', 'Rejected'],
  online: ['已上线', 'Live'], offline: ['已下线', 'Offline']
}
const working = ref('')
async function review(row: AppleDesignSummary) {
  const item = reviews.value[row.uid]
  const current = generation
  if (!item || working.value) return
  working.value = row.uid
  error.value = ''
  try {
    if (item.status === 'pending' && item.submissionId) {
      if (!window.confirm(zh.value ? '确定撤回审核？' : 'Withdraw this submission?')) return
      await appleDesignApi.withdraw(item.submissionId)
    } else {
      const name = window.prompt(zh.value ? '请填写公开署名（最多 64 字）。确认后将生成安装包并提交审核。' : 'Public creator name (max 64 characters). Confirm to submit for review.')?.trim()
      if (!name) return
      if (name.length > 64) throw new Error(zh.value ? '署名过长' : 'Name too long')
      const [{ buildModularWatchface }, { renderModularPreview }, detail] = await Promise.all([
        import('./nativeModularPackage'), import('./modularPreview'), appleDesignApi.get(row.uid)
      ])
      if (detail.version !== row.version) throw new Error(zh.value ? '设计已更新，请刷新' : 'Design changed. Refresh first.')
      const bytes = await buildModularWatchface(detail.config, await renderModularPreview(detail.config))
      if (current !== generation) return
      if (!await appleDesignApi.syncPackage(row.uid, row.version, bytes)) throw new Error('安装包同步失败')
      if (current !== generation) return
      await appleDesignApi.submitReview(row.uid, row.version, name)
    }
    if (current === generation) await refresh()
  } catch (e) {
    if (current === generation) error.value = String(e)
  } finally {
    working.value = ''
  }
}
let generation = 0
const stateKey = () => 'studio:apple-list:' + user.userInfo?.id
function restore() {
  page.value = 1
  search.value = ''
  try {
    const saved = JSON.parse(sessionStorage.getItem(stateKey()) || '{}')
    if (Number.isSafeInteger(saved.page) && saved.page > 0) page.value = saved.page
    if (typeof saved.search === 'string') search.value = saved.search
  } catch {
    /* optional preferences */
  }
  void refresh()
}
async function refresh(reset = false): Promise<void> {
  if (reset) page.value = 1
  const current = ++generation
  const keyword = search.value.trim()
  rows.value = []
  busy.value = true
  error.value = ''
  try {
    const result = await appleDesignApi.list(page.value, keyword)
    if (current !== generation) return
    if (page.value > 1 && !result.records.length) return refresh(true)
    try {
      sessionStorage.setItem(stateKey(), JSON.stringify({ page: page.value, search: keyword }))
    } catch {
      /* optional preferences */
    }
    reviews.value = {}
    if (creator.value) {
      try {
        const progress = await appleDesignApi.progress()
        if (current !== generation) return
        reviews.value = Object.fromEntries(progress.filter(item => result.records.some(row =>
          row.uid === item.uid && row.version === item.version)).map(item => [item.uid, item]))
      } catch {
        if (current !== generation) return
        error.value = zh.value ? '审核状态暂不可用，请刷新重试' : 'Review status unavailable. Refresh to retry.'
      }
    }
    rows.value = result.records
    total.value = result.total
  } catch (e) {
    if (current === generation) error.value = e instanceof Error ? e.message : '加载失败，请重试'
  } finally {
    if (current === generation) busy.value = false
  }
}
function changePage(delta: number) {
  page.value += delta
  void refresh()
}
async function remove(row: AppleDesignSummary) {
  if (!window.confirm(zh.value ? `删除「${row.name}」？` : `Delete “${row.name}”?`)) return
  try {
    await appleDesignApi.delete(row.uid, row.version)
    if (rows.value.length === 1 && page.value > 1) page.value--
    await refresh()
  } catch (e) {
    error.value = e instanceof Error ? e.message : '删除失败'
  }
}
watch(
  () => user.userInfo?.id,
  () => {
    total.value = 0
    restore()
  }
)
onMounted(restore)
onBeforeUnmount(() => {
  generation++
})
</script>
<template>
  <main class="apple-design-list">
    <header>
      <h1>
        {{ zh ? '我的设计' : 'My designs' }}
        <small>Apple Watch · {{ total }}</small>
      </h1>
      <RouterLink class="create" to="/apple-watch/templates">{{ zh ? '＋ 新建设计' : '＋ New design' }}</RouterLink>
      <AppleLocalDesigns :zh="zh" />
    </header>
    <form @submit.prevent="refresh(true)">
      <input v-model="search" maxlength="40" :placeholder="zh ? '搜索设计名称' : 'Search designs'" :aria-label="zh ? '搜索设计名称' : 'Search designs'" />
      <button :disabled="busy">{{ zh ? '搜索' : 'Search' }}</button>
      <button type="button" :disabled="busy" @click="refresh()">{{ zh ? '刷新' : 'Refresh' }}</button>
    </form>
    <p v-if="error" role="alert">{{ error }}</p>
    <p v-if="busy" role="status">{{ zh ? '正在加载…' : 'Loading…' }}</p>
    <p v-else-if="!error && !rows.length">
      {{ search ? (zh ? '没有匹配的设计' : 'No matching designs') : zh ? '还没有保存到此账户的 Apple Watch 设计。' : 'No Apple Watch designs saved to this account yet.' }}
      <RouterLink to="/apple-watch/templates">{{ zh ? '从模板开始' : 'Choose a template' }}</RouterLink>
    </p>
    <div class="cards">
      <article v-for="row in rows" :key="row.uid">
        <img v-if="row.coverUrl" :src="row.coverUrl" :alt="row.name" loading="lazy" />
        <div v-else class="placeholder">{{ appleTemplate(row.template).name }}</div>
        <h2>{{ row.name }}</h2>
        <p>{{ appleTemplate(row.template).name }}</p>
        <section v-if="reviews[row.uid]" class="review">
          <strong>v{{ row.version }} · {{ labels[reviews[row.uid].status][zh ? 0 : 1] }}</strong>
          <span v-if="reviews[row.uid].liveVersion">{{ zh ? '线上版本' : 'Live' }} v{{ reviews[row.uid].liveVersion }} · #{{ reviews[row.uid].productId }}</span>
          <span v-if="reviews[row.uid].status === 'offline'">{{ zh ? '编辑并保存新版本后可重新提审' : 'Save a new version to resubmit.' }}</span>
          <span v-if="reviews[row.uid].reason">{{ reviews[row.uid].reason }}</span>
          <button v-if="['draft', 'pending', 'rejected'].includes(reviews[row.uid].status)" :disabled="!!working" @click="review(row)">
            {{ working === row.uid ? '…' : reviews[row.uid].status === 'pending' ? (zh ? '撤回审核' : 'Withdraw') : (zh ? '提交审核' : 'Submit for review') }}
          </button>
        </section>
        <time>{{ new Date(row.updatedAt).toLocaleString() }}</time>
        <footer>
          <RouterLink v-if="reviews[row.uid]?.status !== 'pending'" :to="{ path: `/apple-watch/${row.template}`, query: { id: row.uid } }">{{ zh ? '继续编辑' : 'Continue editing' }}</RouterLink>
          <button v-if="!reviews[row.uid] || ['draft', 'rejected'].includes(reviews[row.uid].status)" :disabled="!!working" @click="remove(row)">{{ zh ? '删除' : 'Delete' }}</button>
        </footer>
      </article>
    </div>
    <nav v-if="total > 20" aria-label="分页">
      <button :disabled="busy || page === 1" @click="changePage(-1)">{{ zh ? '上一页' : 'Previous' }}</button>
      <span>{{ page }} / {{ Math.max(1, Math.ceil(total / 20)) }}</span>
      <button :disabled="busy || page * 20 >= total" @click="changePage(1)">{{ zh ? '下一页' : 'Next' }}</button>
    </nav>
  </main>
</template>
<style scoped>
.review { display: grid; gap: 6px; margin: 12px 0; overflow-wrap: anywhere; }
.review button { background: #176854; color: white; }

.apple-design-list {
  padding: 28px;
  min-height: 100%;
  box-sizing: border-box;
  background: var(--studio-bg, #f5f6f8);
  font:
    14px -apple-system,
    BlinkMacSystemFont,
    sans-serif;
  color: var(--studio-text, #20272c);
}
header,
form,
footer,
nav {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 24px;
}
h1 {
  flex: 1;
}
a {
  color: var(--studio-text, #20272c);
}
input,
button {
  padding: 8px 12px;
  border: 1px solid var(--studio-border, #dce1e7);
  border-radius: 6px;
  background: var(--studio-surface-raised, #fff);
  color: inherit;
  font: inherit;
}
button {
  cursor: pointer;
}
button:disabled {
  opacity: 0.45;
  cursor: default;
}
.cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 20px;
}
article {
  padding: 20px;
  background: var(--studio-surface-raised, #fff);
  border: 1px solid var(--studio-border, #dce1e7);
  border-radius: 16px;
}
article img {
  width: 100%;
  height: 210px;
  object-fit: contain;
}
h2 {
  font-size: 18px;
  overflow-wrap: anywhere;
}
time {
  display: block;
  font-size: 12px;
  margin-bottom: 16px;
}
nav {
  margin-top: 24px;
  justify-content: center;
}
@media (max-width: 600px) {
  header {
    flex-wrap: wrap;
  }
  h1 {
    flex-basis: 100%;
  }
}
header,
form {
  flex-wrap: wrap;
}
small {
  font-size: 14px;
  font-weight: 400;
  color: var(--studio-text-muted);
}
.create {
  padding: 10px 16px;
  background: var(--studio-primary);
  color: var(--studio-bg);
  border-radius: 8px;
  text-decoration: none;
}
article {
  position: relative;
}
article:hover {
  border-color: var(--studio-primary);
}
footer {
  margin: 0;
  justify-content: space-between;
}
footer a {
  color: var(--studio-primary);
  text-decoration: none;
}
footer a::after {
  content: '';
  position: absolute;
  inset: 0;
}
footer button {
  position: relative;
}
.placeholder {
  display: grid;
  place-items: center;
  height: 210px;
  background: var(--studio-bg);
  border-radius: 12px;
  color: var(--studio-text-muted);
}
</style>
