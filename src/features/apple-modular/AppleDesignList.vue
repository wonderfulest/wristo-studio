<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref, watch } from 'vue'
import { useUserStore } from '@/stores/user'
import { appleDesignApi, type AppleDesignSummary } from './appleDesignApi'
import { appleTemplate } from './appleTemplates'
const user = useUserStore()
const rows = ref<AppleDesignSummary[]>([])
const page = ref(1)
const total = ref(0)
const search = ref('')
const busy = ref(false)
const error = ref('')
let generation = 0
async function refresh(reset = false) {
  if (reset) page.value = 1
  const current = ++generation
  rows.value = []
  busy.value = true
  error.value = ''
  try {
    const result = await appleDesignApi.list(page.value, search.value.trim())
    if (current !== generation) return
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
  if (!window.confirm(`删除「${row.name}」？`)) return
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
    void refresh(true)
  }
)
onMounted(() => {
  void refresh()
})
onBeforeUnmount(() => {
  generation++
})
</script>
<template>
  <main class="apple-design-list">
    <header>
      <h1>Apple Watch 设计</h1>
      <RouterLink to="/designs">返回设计列表</RouterLink>
      <RouterLink to="/apple-watch/templates">新建设计</RouterLink>
    </header>
    <form @submit.prevent="refresh(true)">
      <input v-model="search" maxlength="40" placeholder="搜索设计名称" aria-label="搜索设计名称" />
      <button :disabled="busy">搜索</button>
      <button type="button" :disabled="busy" @click="refresh()">刷新</button>
    </form>
    <p v-if="error" role="alert">{{ error }}</p>
    <p v-if="busy" role="status">正在加载…</p>
    <p v-else-if="!error && !rows.length">还没有保存到此账户的 Apple Watch 设计。</p>
    <div class="cards">
      <article v-for="row in rows" :key="row.uid">
        <img v-if="row.coverUrl" :src="row.coverUrl" :alt="row.name" loading="lazy" />
        <h2>{{ row.name }}</h2>
        <p>{{ appleTemplate(row.template).name }}</p>
        <time>{{ new Date(row.updatedAt).toLocaleString() }}</time>
        <footer>
          <RouterLink :to="{ path: `/apple-watch/${row.template}`, query: { id: row.uid } }">继续编辑</RouterLink>
          <button @click="remove(row)">删除</button>
        </footer>
      </article>
    </div>
    <nav aria-label="分页">
      <button :disabled="busy || page === 1" @click="changePage(-1)">上一页</button>
      <span>{{ page }} / {{ Math.max(1, Math.ceil(total / 20)) }}</span>
      <button :disabled="busy || page * 20 >= total" @click="changePage(1)">下一页</button>
    </nav>
  </main>
</template>
<style scoped>
.apple-design-list {
  padding: 28px;
  min-height: 100vh;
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
</style>
