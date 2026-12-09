<template>
  <div class="faces-page">
    <GlobalHeader />

    <main>
      <section class="catalog-controls" aria-label="Search and filter watch faces">
        <div class="catalog-controls-inner">
          <div class="catalog-heading">
            <div>
              <div class="title-row">
                <h1>Discover watch faces</h1>
                <RouterLink class="create-link" to="/design">Open Studio ↗</RouterLink>
              </div>
              <p class="intro">Independent creators. A face for every day.</p>
            </div>
            <form class="search" role="search" @submit.prevent="search">
              <label class="sr-only" for="face-search">Search watch faces by name or ID</label>
              <input id="face-search" v-model="draft" type="search" placeholder="Search by name or watch face ID…" />
              <button type="submit">Search <span aria-hidden="true">↗</span></button>
            </form>
          </div>
          <div class="filters">
            <label>
              Device
              <select v-model="device" @change="resetPage">
                <option value="">All devices</option>
                <option v-for="item in devices" :key="item.id" :value="String(item.id)">{{ item.displayName }}</option>
              </select>
            </label>
            <label>
              Allow copying
              <select v-model="allowRemix" @change="resetPage">
                <option value="">All</option>
                <option value="true">Allowed</option>
                <option value="false">Not allowed</option>
              </select>
            </label>
            <label>
              Sort
              <span v-if="keyword">Relevance</span>
              <select v-else v-model="sort" @change="resetPage">
                <option value="download:desc">Most popular</option>
                <option value="createdAt:desc">Newest</option>
              </select>
            </label>
            <label class="creator-toggle">
              Show creators
              <input v-model="showCreators" type="checkbox" role="switch" aria-label="Show creators" />
              <span class="switch-track" aria-hidden="true"></span>
            </label>
          </div>
        </div>
      </section>
      <section class="catalog" aria-labelledby="catalog-title" :aria-busy="loading">
        <div class="catalog-toolbar">
          <h2 id="catalog-title">{{ keyword ? `Results for “${keyword}”` : sort === 'download:desc' ? 'Popular watch faces' : 'Fresh from our creators' }}</h2>
          <p class="result-count" role="status">{{ loading ? 'Finding your next favorite…' : `${total.toLocaleString()} watch faces` }}</p>
        </div>
        <div v-if="error" class="empty" role="alert">
          <h3>We couldn’t load the collection.</h3>
          <p>{{ error }}</p>
          <button @click="refresh">Try again</button>
        </div>
        <div v-else-if="loading" class="face-grid">
          <div v-for="n in 10" :key="n" class="skeleton">
            <div></div>
            <span></span>
          </div>
        </div>
        <div v-else-if="!faces.length" class="empty">
          <h3>No faces found.</h3>
          <p>Try another search or choose a different device.</p>
          <button @click="clearFilters">Browse all faces</button>
        </div>
        <div v-else class="face-grid">
          <FaceCard v-for="face in faces" :key="face.appId" :face="face" :show-creator="showCreators" />
        </div>
        <div v-if="!loading && !error && pages > 1" class="pagination">
          <button :disabled="page === 1" @click="changePage(-1)">← Previous</button>
          <span>Page {{ page }} of {{ pages }}</span>
          <button :disabled="page >= pages" @click="changePage(1)">Next →</button>
        </div>
      </section>
    </main>
    <footer class="site-footer">
      <div class="footer-main">
        <div class="footer-intro">
          <RouterLink to="/faces" class="footer-brand">
            <img src="https://cdn.wristo.io/brands/wristo-logo/svg/wristo-mark.svg" alt="" width="28" height="28" />
            <span>Wristo Studio</span>
          </RouterLink>
          <p>Create and share watch faces for Garmin devices — no coding needed.</p>
          <small>Not affiliated with Garmin Ltd.</small>
        </div>
        <nav aria-label="Footer tools" class="footer-column">
          <h2>Tools</h2>
          <RouterLink to="/design">Wristo Studio</RouterLink>
          <RouterLink to="/fonts/bitmap-maker">Bitmap Font Maker</RouterLink>
          <RouterLink to="/prg-installer">Installer</RouterLink>
        </nav>
        <nav aria-label="Footer resources" class="footer-column">
          <h2>Resources</h2>
          <RouterLink to="/wiki">Wiki & FAQ</RouterLink>
          <RouterLink to="/FAQ">Help &amp; FAQ</RouterLink>
          <a href="https://wiki.wristo.io/" target="_blank" rel="noopener noreferrer">Wristo Wiki</a>
        </nav>
        <nav aria-label="Footer account" class="footer-column">
          <h2>Account</h2>
          <RouterLink to="/profile">My account</RouterLink>
          <RouterLink to="/pricing" class="footer-premium">Premium plans <span aria-hidden="true">✦</span></RouterLink>
          <a href="mailto:support@wristo.io">Contact us</a>
        </nav>
      </div>
      <div class="footer-bottom">
        <p>© {{ new Date().getFullYear() }} Wristo. All rights reserved.</p>
        <nav aria-label="Legal">
          <a href="https://wristo.io/terms-and-conditions">Terms and Conditions</a>
          <a href="https://wristo.io/privacy-policy">Privacy Policy</a>
        </nav>
      </div>
    </footer>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import '@fontsource/roboto-condensed/latin-700.css'
import '@fontsource/yantramanav/latin-400.css'
import '@fontsource/yantramanav/latin-700.css'
import GlobalHeader from '@/components/layout/GlobalHeader.vue'
import FaceCard from './faces/FaceCard.vue'
import { loadFaces, loadFaceDevices, type PublishedFace, type FaceDevice } from './faces/catalog'
const creatorPreferenceKey = 'wristo-faces-show-creators'
const showCreators = ref(false)
try { showCreators.value = localStorage.getItem(creatorPreferenceKey) === 'true' } catch { /* Storage may be unavailable. */ }
watch(showCreators, value => {
  try { localStorage.setItem(creatorPreferenceKey, String(value)) } catch { /* Keep the toggle usable without storage. */ }
})
const faces = ref<PublishedFace[]>([])
const devices = ref<FaceDevice[]>([])
const draft = ref(''),
  keyword = ref(''),
  device = ref(String(useRoute().query.device || '')),
  allowRemix = ref(''),
  sort = ref('createdAt:desc')
const page = ref(1),
  pages = ref(0),
  total = ref(0),
  loading = ref(true),
  error = ref('')
let request = 0
async function refresh() {
  const current = ++request
  loading.value = true
  error.value = ''
  try {
    const result = await loadFaces({ keyword: keyword.value, device: device.value, sort: sort.value, page: page.value, allowRemix: allowRemix.value === '' ? undefined : allowRemix.value === 'true' })
    if (current !== request) return
    faces.value = result.list || []
    total.value = result.total
    pages.value = result.pages
  } catch (cause) {
    if (current === request) error.value = cause instanceof Error ? cause.message : 'Please try again.'
  } finally {
    if (current === request) loading.value = false
  }
}
function resetPage() {
  page.value = 1
  void refresh()
}
function search() {
  keyword.value = draft.value.trim()
  resetPage()
}
function clearFilters() {
  draft.value = ''
  keyword.value = ''
  device.value = ''
  allowRemix.value = ''
  resetPage()
}
function changePage(delta: number) {
  page.value += delta
  void refresh()
  document.querySelector('.catalog')?.scrollIntoView({ behavior: 'smooth' })
}
onMounted(() => {
  void refresh()
  void loadFaceDevices()
    .then((result) => {
      devices.value = result
    })
    .catch(() => {
      /* Catalog remains usable if devices are unavailable. */
    })
})
</script>

<style scoped>
.faces-page {
  --ink: #252b29;
  --muted: #707771;
  --line: #e4e7e1;
  --accent: #c9ed75;
  background: #fff;
  color: var(--ink);
  min-height: 100vh;
  font-family: 'Yantramanav', sans-serif;
  font-size: 16px;
}
a {
  color: inherit;
  text-decoration: none;
}

.catalog-controls { position: sticky; top: var(--studio-header-height, 56px); z-index: 20; background: #f7f8f3; border-bottom: 1px solid var(--line); }
.catalog-controls-inner { max-width: 1280px; margin: auto; padding: 24px 24px 16px; }
.catalog-heading { display: grid; grid-template-columns: 1fr minmax(300px, 500px); align-items: center; gap: 24px; margin-bottom: 20px; }
.title-row { display: flex; align-items: center; flex-wrap: wrap; gap: 8px 20px; }
h1 { font-family: 'Roboto Condensed', sans-serif; font-size: 32px; line-height: 1.15; letter-spacing: -0.7px; margin: 0; }
.create-link { font-size: 13px; color: #087d78; white-space: nowrap; }
.create-link:hover { text-decoration: underline; text-underline-offset: 4px; }
.intro { color: var(--muted); margin: 6px 0 0; font-size: 15px; }
.search { display: flex; border: 1px solid #d9ded1; border-radius: 9px; overflow: hidden; background: white; }
.search input { min-width: 0; flex: 1; border: 0; padding: 13px 16px; font: inherit; background: transparent; color: var(--ink); }
.search:focus-within { outline: 2px solid #608928; outline-offset: 2px; }
button { font: inherit; cursor: pointer; color: inherit; }
.search button { background: var(--accent); border: 0; padding: 0 20px; font-weight: 700; }
.search button span { margin-left: 12px; }
.catalog { max-width: 1280px; margin: auto; padding: 22px 24px 64px; scroll-margin-top: 240px; }
.catalog-toolbar { display: flex; align-items: baseline; justify-content: space-between; flex-wrap: wrap; gap: 8px 20px; margin-bottom: 18px; }
h2 { font-family: 'Roboto Condensed', sans-serif; font-size: 22px; margin: 0; line-height: 1.2; overflow-wrap: anywhere; }
.result-count { font-size: 13px; color: var(--muted); margin: 0; }
.filters {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}
.filters label {
  display: flex;
  align-items: center;
  gap: 8px;
  border: 1px solid var(--line);
  border-radius: 7px;
  padding: 9px 12px;
  background: white;
  color: var(--muted);
  font-size: 13px;
}
.creator-toggle { position: relative; cursor: pointer; }
.creator-toggle input { position: absolute; opacity: 0; width: 1px; height: 1px; }
.switch-track { width: 32px; height: 18px; border-radius: 12px; background: var(--muted); position: relative; flex-shrink: 0; }
.switch-track::after { content: ''; position: absolute; width: 14px; height: 14px; top: 2px; left: 2px; border-radius: 50%; background: white; transition: transform .15s; }
.creator-toggle input:checked + .switch-track { background: #087d78; }
.creator-toggle input:checked + .switch-track::after { transform: translateX(14px); }
.creator-toggle input:focus-visible + .switch-track { outline: 2px solid #087d78; outline-offset: 3px; }
.filters select {
  font: inherit;
  font-weight: 600;
  color: var(--ink);
  border: 0;
  background: white;
  max-width: 170px;
}
.face-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 22px 18px;
}
.empty {
  text-align: center;
  padding: 65px 15px;
  color: var(--muted);
}
.empty h3 {
  color: var(--ink);
}
.empty button,
.pagination button {
  background: #f1f4e9;
  border: 1px solid #dbe2cf;
  padding: 10px 18px;
  border-radius: 6px;
}
.pagination {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 24px;
  margin-top: 36px;
  font-size: 14px;
}
button:disabled {
  opacity: 0.4;
  cursor: default;
}
.skeleton {
  border: 1px solid var(--line);
  padding: 12px;
  border-radius: 10px;
}
.skeleton div {
  aspect-ratio: 1;
  background: #f0f2eb;
  border-radius: 7px;
}
.skeleton span {
  display: block;
  height: 15px;
  background: #f0f2eb;
  width: 70%;
  margin: 18px 0 6px;
}
.site-footer {
  border-top: 1px solid var(--line);
  background: #fff;
  color: #626963;
  font-size: 14px;
}
.footer-main {
  display: grid;
  grid-template-columns: 1.4fr repeat(3, 1fr);
  gap: 48px;
  padding: 36px 32px 30px;
}
.footer-brand {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  color: var(--ink);
  font-family: 'Roboto Condensed', sans-serif;
  font-size: 18px;
  font-weight: 700;
}
.footer-intro p {
  max-width: 290px;
  margin: 12px 0 8px;
  line-height: 1.6;
}
.footer-intro small { font-size: 12px; }
.footer-column {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
}
.footer-column h2 {
  margin: 3px 0 5px;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 1.8px;
  text-transform: uppercase;
}
.footer-column a { line-height: 1.6; }
.footer-column .footer-premium { color: #94651b; }
.site-footer a:hover {
  color: var(--ink);
  text-decoration: underline;
  text-underline-offset: 4px;
}
.footer-bottom {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px 32px;
  border-top: 1px solid #f0f1ee;
  padding: 16px 32px;
  font-size: 12px;
}
.footer-bottom p { margin: 0; }
.footer-bottom nav {
  display: flex;
  flex-wrap: wrap;
  gap: 12px 24px;
}
@media (max-width: 800px) {
  .footer-main {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 28px;
    padding: 28px 24px;
  }
  .footer-bottom { flex-wrap: wrap; padding: 16px 24px; }
}
@media (max-width: 520px) {
  .footer-main { gap: 24px 16px; padding: 28px 20px; }
  .footer-intro { grid-column: 1 / -1; }
  .footer-bottom { padding: 16px 20px; }
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  border: 0;
}
a:focus-visible,
button:focus-visible,
input:focus-visible,
select:focus-visible {
  outline: 2px solid #608928;
  outline-offset: 3px;
}
@media (max-width: 1100px) {
  .face-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}

@media (max-width: 800px) {
  .catalog-controls-inner { padding: 18px 24px 14px; }
  .catalog-heading { grid-template-columns: 1fr; gap: 14px; margin-bottom: 12px; }
  .title-row { justify-content: space-between; }
  h1 { font-size: 28px; }
  .intro { display: none; }
  .filters { flex-wrap: nowrap; overflow-x: auto; padding-bottom: 3px; }
  .filters label { flex-shrink: 0; white-space: nowrap; }
  .face-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .catalog { scroll-margin-top: 280px; }
}
@media (max-width: 520px) {
  .catalog-controls-inner { padding: 14px 16px 10px; }
  h1 { font-size: 25px; }
  .create-link { font-size: 12px; }
  .search input { padding: 12px; font-size: 16px; }
  .search button { padding: 0 16px; }
  .search button span { display: none; }
  .filters label { padding: 9px; }
  .filters select { max-width: 140px; }
  .face-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px 10px; }
  .catalog { padding: 18px 16px 42px; }
  h2 { font-size: 20px; }
  .catalog-toolbar { margin-bottom: 14px; }
  .pagination { gap: 12px; }
  .pagination button { padding: 8px 10px; }
}
</style>
