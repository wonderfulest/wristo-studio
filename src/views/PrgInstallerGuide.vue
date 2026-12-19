<template>
  <div class="prg-installer-guide">
    <header class="guide-hero">
      <div class="hero-mark">CIQ</div>
      <div>
        <p class="eyebrow">Wristo Studio</p>
        <h1>{{ t('prgInstallerGuide.title') }}</h1>
        <p class="subtitle">{{ t('prgInstallerGuide.subtitle') }}</p>
      </div>
    </header>

    <nav class="audience-nav" :aria-label="t('prgInstallerGuide.chooseAudience')">
      <button v-for="audience in audiences" :key="audience" type="button" :data-test="`audience-${audience}`" :aria-pressed="activeAudience === audience" @click="activeAudience = audience">
        <strong>{{ t(`prgInstallerGuide.${audience}Title`) }}</strong>
        <span>{{ t(`prgInstallerGuide.${audience}Summary`) }}</span>
      </button>
    </nav>

    <section class="audience-intro" aria-live="polite">
      <h2>{{ t(`prgInstallerGuide.${activeAudience}Title`) }}</h2>
      <p>{{ t(`prgInstallerGuide.${activeAudience}Intro`) }}</p>
    </section>

    <section v-if="activeAudience === 'watch'" class="guide-section" data-test="watch-install">
      <div class="section-heading">
        <span>01</span>
        <h2>{{ t('prgInstallerGuide.deviceTitle') }}</h2>
      </div>
      <p class="method-note">{{ t('prgInstallerGuide.deviceAvailability') }}</p>
      <ol class="steps">
        <li v-for="number in 4" :key="number">
          <div class="step-number">{{ number }}</div>
          <div>
            <h3>{{ t(`prgInstallerGuide.deviceStep${number}Title`) }}</h3>
            <p>{{ t(`prgInstallerGuide.deviceStep${number}Body`) }}</p>
            <a v-if="number === 2" class="download-jump" href="#prg-installer-downloads" @click.prevent="scrollToDownloads">
              {{ t('prgInstallerGuide.jumpToDownloads') }} <span aria-hidden="true">↓</span>
            </a>
          </div>
        </li>
      </ol>
    </section>

    <section v-if="isMobileGuide" class="guide-section" data-test="mobile-install">
      <ol class="steps">
        <li v-for="(step, index) in ['save', activeAudience, 'connect', activeAudience + 'Sync']" :key="step">
          <div class="step-number">{{ index + 1 }}</div>
          <div>
            <h3>{{ t(`prgInstallerGuide.mobile.${step}Title`) }}</h3>
            <p>{{ t(`prgInstallerGuide.mobile.${step}Body`) }}</p>
          </div>
        </li>
      </ol>
    </section>

    <div v-if="!isMobileGuide" id="prg-installer-downloads" ref="downloadHeading" class="download-heading" tabindex="-1">
      <h2>{{ t('prgInstallerGuide.download') }}</h2>
      <p>{{ t(activeAudience === 'watch' ? 'prgInstallerGuide.downloadHint' : 'prgInstallerGuide.designerDownloadHint') }}</p>
    </div>
    <el-tabs v-if="!isMobileGuide" v-model="activePlatform" class="platform-tabs">
      <el-tab-pane v-for="platform in platforms" :key="platform" :name="platform" :label="platformLabel(platform)">
        <section v-if="platform === 'mac'" class="download-card">
          <div>
            <h2>{{ platformLabel(platform) }}</h2>
            <select v-if="macArchitectures.length > 1" v-model="activeMacArchitecture" class="architecture-select" data-test="prg-installer-mac-architecture" aria-label="macOS architecture">
              <option :value="null" disabled>Architecture</option>
              <option v-for="arch in macArchitectures" :key="arch" :value="arch">{{ architectureLabel(arch) }}</option>
            </select>
            <dl class="release-meta">
              <template v-if="releaseFor(platform).architecture">
                <dt>Architecture</dt>
                <dd :data-test="`prg-installer-${platform}-architecture-label`">
                  {{ architectureLabel(releaseFor(platform).architecture!) }}
                </dd>
              </template>
              <template v-if="releaseFor(platform).version">
                <dt>{{ t('prgInstallerGuide.version') }}</dt>
                <dd>{{ releaseFor(platform).version }}</dd>
              </template>
              <template v-if="releaseFor(platform).requirements">
                <dt>{{ t('prgInstallerGuide.requirements') }}</dt>
                <dd>{{ releaseFor(platform).requirements }}</dd>
              </template>
              <template v-if="releaseFor(platform).sha256">
                <dt>{{ t('prgInstallerGuide.sha256') }}</dt>
                <dd class="checksum">{{ releaseFor(platform).sha256 }}</dd>
              </template>
            </dl>
          </div>
          <a v-if="releaseFor(platform).available && releaseFor(platform).url" :data-test="`prg-installer-download-${platform}`" :href="releaseFor(platform).url!" rel="noopener noreferrer">
            <el-button type="primary" size="large">{{ t('prgInstallerGuide.download') }}</el-button>
          </a>
          <el-button v-else :data-test="`prg-installer-download-${platform}-unavailable`" size="large" disabled>
            {{ t('prgInstallerGuide.downloadUnavailable') }}
          </el-button>
        </section>
        <section v-else class="download-card windows-download-card">
          <div class="windows-downloads">
            <h2>{{ platformLabel(platform) }}</h2>
            <article v-for="kind in hasWindowsInstaller ? windowsInstallerKinds : []" :key="kind" class="installer-option">
              <div class="installer-details">
                <div class="installer-heading">
                  <h3>{{ t(kind === 'exe' ? 'prgInstallerGuide.windowsExe' : 'prgInstallerGuide.windowsMsi') }}</h3>
                  <span v-if="kind === 'exe'" class="recommended">{{ t('prgInstallerGuide.recommended') }}</span>
                </div>
                <p>{{ t(kind === 'exe' ? 'prgInstallerGuide.windowsExeDescription' : 'prgInstallerGuide.windowsMsiDescription') }}</p>
                <dl v-if="windowsInstallerFor(kind).available" class="release-meta installer-meta">
                  <template v-if="windowsInstallerFor(kind).version">
                    <dt>{{ t('prgInstallerGuide.version') }}</dt>
                    <dd>{{ windowsInstallerFor(kind).version }}</dd>
                  </template>
                  <template v-if="windowsInstallerFor(kind).sha256">
                    <dt>{{ t('prgInstallerGuide.sha256') }}</dt>
                    <dd :data-test="`prg-installer-windows-${kind}-sha256`" class="checksum">{{ windowsInstallerFor(kind).sha256 }}</dd>
                  </template>
                </dl>
              </div>
              <a
                v-if="windowsInstallerFor(kind).available && windowsInstallerFor(kind).url"
                :data-test="`prg-installer-download-windows-${kind}`"
                :href="windowsInstallerFor(kind).url!"
                rel="noopener noreferrer">
                <el-button :type="kind === 'exe' ? 'primary' : 'default'" size="large">{{ t('prgInstallerGuide.download') }}</el-button>
              </a>
              <el-button v-else :data-test="`prg-installer-download-windows-${kind}-unavailable`" size="large" disabled>
                {{ t('prgInstallerGuide.downloadUnavailable') }}
              </el-button>
            </article>
            <el-button v-if="!hasWindowsInstaller" data-test="prg-installer-download-windows-unavailable" size="large" disabled>
              {{ t('prgInstallerGuide.downloadUnavailable') }}
            </el-button>
          </div>
        </section>
      </el-tab-pane>
    </el-tabs>

    <section v-if="activeAudience === 'designer'" data-onboarding="install" class="guide-section" data-test="designer-preview">
      <div class="section-heading">
        <span>01</span>
        <h2>{{ t('prgInstallerGuide.getReady') }}</h2>
      </div>
      <ol class="steps">
        <li v-for="step in steps" :key="step.title" data-test="prg-installer-step">
          <div class="step-number">{{ step.number }}</div>
          <div>
            <h3>{{ t(step.title) }}</h3>
            <p>{{ t(step.body) }}</p>
          </div>
        </li>
      </ol>
      <a class="sdk-link" href="https://developer.garmin.com/connect-iq/sdk/" target="_blank" rel="noopener noreferrer">{{ t('prgInstallerGuide.garminSdk') }} ↗</a>
    </section>

    <section v-if="activeAudience === 'watch'" class="guide-section manual-install" aria-labelledby="manual-install-title">
      <div class="section-heading">
        <span>02</span>
        <h2 id="manual-install-title">{{ t('prgInstallerGuide.manualTitle') }}</h2>
      </div>
      <p>{{ t('prgInstallerGuide.manualIntro') }}</p>
      <code class="manual-path">{{ t('prgInstallerGuide.manualPath') }}</code>
      <ol>
        <li>{{ t('prgInstallerGuide.manualStep1') }}</li>
        <li>{{ t('prgInstallerGuide.manualStep2') }}</li>
        <li>{{ t('prgInstallerGuide.manualStep3') }}</li>
      </ol>
      <p>{{ t('prgInstallerGuide.usbWindows') }}</p>
      <p>{{ t('prgInstallerGuide.usbMac') }}</p>
      <p class="manual-note">{{ t('prgInstallerGuide.manualNote') }}</p>
    </section>

    <div v-if="!isMobileGuide" class="info-grid">
      <section class="guide-section compact">
        <div class="section-heading">
          <span>03</span>
          <h2>{{ t('prgInstallerGuide.limitationsTitle') }}</h2>
        </div>
        <ul>
          <li>{{ t('prgInstallerGuide.deviceLimit') }}</li>
          <li v-if="activeAudience === 'designer'">{{ t('prgInstallerGuide.simulatorLimit') }}</li>
          <li v-else>{{ t('prgInstallerGuide.manualNote') }}</li>
        </ul>
      </section>
      <section class="guide-section compact">
        <div class="section-heading">
          <span>04</span>
          <h2>{{ t('prgInstallerGuide.troubleshootingTitle') }}</h2>
        </div>
        <ul>
          <template v-if="activeAudience === 'designer'">
            <li>{{ t('prgInstallerGuide.troublePrgInstaller') }}</li>
            <li>{{ t('prgInstallerGuide.troubleSdk') }}</li>
            <li>{{ t('prgInstallerGuide.troubleSimulator') }}</li>
          </template>
          <template v-else>
            <li>{{ t('prgInstallerGuide.troubleUsb') }}</li>
            <li>{{ t('prgInstallerGuide.troubleModel') }}</li>
          </template>
        </ul>
      </section>
    </div>

    <section v-if="activeAudience === 'designer'" class="guide-section">
      <h2>{{ t('prgInstallerGuide.testWatchTitle') }}</h2>
      <p>{{ t('prgInstallerGuide.simulatorLimit') }}</p>
      <el-button data-test="switch-to-watch" @click="activeAudience = 'watch'">{{ t('prgInstallerGuide.watchTitle') }}</el-button>
    </section>
    <footer>
      <router-link to="/designs">
        <el-button>{{ t('prgInstallerGuide.returnStudio') }}</el-button>
      </router-link>
    </footer>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from '@/i18n'
import { detectPrgInstallerPlatform, getPrgInstallerReleases, type PrgInstallerPlatform, type PrgInstallerRelease } from '@/features/prg-installer/config'
import { loadPrgInstallerReleases, type MacPrgInstallerArch, type WindowsInstallerKind } from '@/features/prg-installer/manifest'

const { t } = useI18n()
const downloadHeading = ref<HTMLElement | null>(null)
const scrollToDownloads = () => {
  const target = downloadHeading.value
  if (!target) return
  target.focus({ preventScroll: true })
  target.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start' })
}
const audiences = ['watch', 'designer', 'wechat', 'ios'] as const
const activeAudience = ref<(typeof audiences)[number]>('watch')
const isMobileGuide = computed(() => activeAudience.value === 'wechat' || activeAudience.value === 'ios')
const platforms: PrgInstallerPlatform[] = ['windows', 'mac']
const releases = ref(getPrgInstallerReleases())
const macReleases = ref<Partial<Record<MacPrgInstallerArch, PrgInstallerRelease>>>({})
const macArchitectures = ref<MacPrgInstallerArch[]>([])
const windowsInstallers = ref<Partial<Record<WindowsInstallerKind, PrgInstallerRelease>>>({})
const windowsInstallerKinds: WindowsInstallerKind[] = ['exe', 'msi']
const activeMacArchitecture = ref<MacPrgInstallerArch | null>(null)
const activePlatform = ref<PrgInstallerPlatform>(detectPrgInstallerPlatform(navigator.platform))
const platformLabel = (platform: PrgInstallerPlatform) => t(platform === 'mac' ? 'prgInstallerGuide.platformMac' : 'prgInstallerGuide.platformWindows')
const architectureLabel = (arch: MacPrgInstallerArch) => ({ arm64: 'Apple Silicon (arm64)', x64: 'Intel (x64)', universal: 'Universal' })[arch]
const releaseFor = (platform: PrgInstallerPlatform): PrgInstallerRelease => {
  if (platform !== 'mac' || macArchitectures.value.length <= 1) return releases.value[platform]
  if (!activeMacArchitecture.value) return { ...releases.value.mac, available: false, url: null }
  return macReleases.value[activeMacArchitecture.value] ?? { ...releases.value.mac, available: false, url: null }
}
const windowsInstallerFor = (kind: WindowsInstallerKind): PrgInstallerRelease => {
  if (windowsInstallers.value[kind]) return windowsInstallers.value[kind]!
  if (kind === 'exe') return releases.value.windows
  return { ...releases.value.windows, available: false, url: null, sha256: null }
}
const hasWindowsInstaller = computed(() => windowsInstallerKinds.some((kind) => windowsInstallerFor(kind).available))

onMounted(async () => {
  const result = await loadPrgInstallerReleases({ fallback: releases.value })
  releases.value = result.releases
  macReleases.value = result.macReleases
  macArchitectures.value = result.macArchitectures
  windowsInstallers.value = result.windowsInstallers
  activeMacArchitecture.value = result.macArchitectures.length === 1 ? result.macArchitectures[0] : null
})
const steps = [
  { number: '1', title: 'prgInstallerGuide.step1Title', body: 'prgInstallerGuide.step1Body' },
  { number: '2', title: 'prgInstallerGuide.step2Title', body: 'prgInstallerGuide.step2Body' },
  { number: '3', title: 'prgInstallerGuide.step3Title', body: 'prgInstallerGuide.step3Body' },
  { number: '4', title: 'prgInstallerGuide.step4Title', body: 'prgInstallerGuide.step4Body' },
  { number: '5', title: 'prgInstallerGuide.step5Title', body: 'prgInstallerGuide.step5Body' }
]
</script>

<style scoped>
.download-heading {
  scroll-margin-top: 112px;
}
.download-jump {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin-top: 12px;
  color: var(--el-color-primary);
  font-weight: 600;
  text-decoration: underline;
  text-underline-offset: 4px;
}
.sdk-link:focus-visible,
.architecture-select:focus-visible,
.download-jump:focus-visible {
  outline: 2px solid var(--el-color-primary);
  outline-offset: 4px;
}

.prg-installer-guide {
  color: var(--studio-text);
  max-width: 1120px;
  margin: 0 auto;
  padding: 64px 28px 80px;
}
.audience-nav {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.audience-nav button {
  padding: 24px;
  text-align: left;
  border: 1px solid var(--studio-border);
  border-radius: 16px;
  background: var(--studio-surface-raised);
  color: var(--studio-text);
  cursor: pointer;
  font: inherit;
}
.audience-nav button:hover {
  border-color: var(--studio-primary-border);
  background: var(--studio-surface-soft);
}
.audience-nav button[aria-pressed='true'] {
  background: var(--studio-primary-soft);
  border-color: var(--studio-primary);
  box-shadow: inset 0 0 0 1px var(--studio-primary);
}
.audience-nav button:focus-visible {
  outline: 3px solid var(--studio-primary);
  outline-offset: 3px;
}
.audience-nav strong,
.audience-nav span {
  display: block;
}
.audience-nav strong {
  font-size: 20px;
  margin-bottom: 10px;
}
.audience-nav span,
.audience-intro p,
.download-heading p {
  line-height: 1.65;
  color: var(--studio-text-muted);
}
.audience-intro {
  margin-top: 28px;
  padding: 4px 0;
}
.download-heading {
  margin-top: 32px;
}
@media (max-width: 720px) {
  .audience-nav {
    grid-template-columns: 1fr;
  }
}
.architecture-select {
  min-width: 210px;
  margin-top: 12px;
  padding: 9px 12px;
  border: 1px solid var(--studio-border);
  border-radius: 8px;
  background: var(--studio-surface-raised);
  color: var(--studio-text);
}
.guide-hero {
  display: flex;
  align-items: flex-start;
  gap: 28px;
  margin-bottom: 44px;
}
.hero-mark {
  display: grid;
  place-items: center;
  width: 76px;
  height: 76px;
  flex: 0 0 auto;
  border-radius: 20px;
  background: var(--studio-primary-soft);
  border: 1px solid var(--studio-primary-border);
  color: var(--studio-primary);
  font-size: 21px;
  font-weight: 800;
  letter-spacing: 0.08em;
}
.eyebrow {
  margin: 0 0 8px;
  color: var(--studio-text-muted);
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.13em;
  text-transform: uppercase;
}
h1 {
  margin: 0;
  color: var(--studio-text);
  font-size: clamp(34px, 5vw, 58px);
  line-height: 1.05;
}
.subtitle {
  max-width: 720px;
  margin: 18px 0 10px;
  color: var(--studio-text-muted);
  font-size: 19px;
  line-height: 1.6;
}
.platform-tabs {
  margin-bottom: 44px;
}
.download-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 32px;
  padding: 30px;
  border: 1px solid var(--studio-border);
  border-radius: 18px;
  background: var(--studio-surface);
}
.download-card > div {
  min-width: 0;
}
.download-card h2 {
  margin: 0 0 16px;
  font-size: 25px;
}
.windows-download-card {
  display: block;
}
.windows-downloads {
  width: 100%;
}
.installer-option {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  padding: 20px 0;
  border-top: 1px solid var(--studio-border);
}
.installer-details {
  min-width: 0;
}
.installer-heading {
  flex-wrap: wrap;
  display: flex;
  align-items: center;
  gap: 10px;
}
.installer-heading h3 {
  margin: 0;
  font-size: 18px;
}
.recommended {
  padding: 3px 8px;
  border-radius: 999px;
  background: var(--studio-primary-soft);
  color: var(--studio-primary);
  font-size: 12px;
  font-weight: 700;
}
.installer-details p {
  margin: 6px 0 12px;
  color: var(--studio-text-muted);
}
.installer-meta {
  font-size: 13px;
}
.release-meta {
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr);
  gap: 8px 18px;
  margin: 0;
  color: var(--studio-text-muted);
}
.release-meta dt {
  font-weight: 600;
}
.release-meta dd {
  margin: 0;
}
.checksum {
  overflow-wrap: anywhere;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 12px;
}
.guide-section {
  box-shadow: var(--studio-shadow-sm);
  margin-top: 32px;
  padding: 32px;
  border-radius: 18px;
  background: var(--studio-surface);
  border: 1px solid var(--studio-border);
}
.section-heading {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 24px;
}
.section-heading span {
  color: var(--studio-primary);
  font-size: 13px;
  font-weight: 800;
  letter-spacing: 0.12em;
}
.section-heading h2 {
  margin: 0;
  font-size: 25px;
}
.method-note {
  margin: 0 0 24px;
  color: var(--studio-text-muted);
  line-height: 1.65;
}
.steps {
  display: grid;
  gap: 24px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.steps li {
  display: grid;
  grid-template-columns: 38px 1fr;
  gap: 16px;
}
.step-number {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: var(--studio-primary-soft);
  color: var(--studio-primary);
  font-weight: 800;
}
.steps h3 {
  margin: 2px 0 5px;
  font-size: 17px;
}
.steps p,
.compact li {
  margin: 0;
  color: var(--studio-text-muted);
  line-height: 1.65;
}
.sdk-link {
  display: inline-block;
  margin-top: 24px;
  color: var(--studio-primary);
  font-weight: 650;
  text-decoration: none;
}
.manual-install p,
.manual-install li {
  color: var(--studio-text-muted);
  line-height: 1.65;
}
.manual-path {
  display: block;
  padding: 14px 18px;
  border-radius: 10px;
  background: var(--studio-surface-soft);
  overflow-wrap: anywhere;
}
.manual-install ol {
  display: grid;
  gap: 12px;
  padding-left: 24px;
}
.manual-note {
  margin-bottom: 0;
  font-weight: 600;
}
.info-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 24px;
}
.compact ul {
  display: grid;
  gap: 14px;
  margin: 0;
  padding-left: 20px;
}
footer {
  margin-top: 36px;
  text-align: center;
}
@media (max-width: 720px) {
  .prg-installer-guide {
    padding: 36px 18px 56px;
  }
  .guide-hero {
    display: block;
  }
  .hero-mark {
    margin-bottom: 24px;
  }
  .download-card {
    align-items: stretch;
    flex-direction: column;
  }
  .download-card a,
  .download-card :deep(.el-button) {
    width: 100%;
  }
  .installer-option {
    align-items: stretch;
    flex-direction: column;
  }
  .release-meta {
    grid-template-columns: 1fr;
    gap: 3px;
  }
  .release-meta dd {
    margin-bottom: 8px;
  }
  .info-grid {
    grid-template-columns: 1fr;
    gap: 0;
  }
  .guide-section {
    padding: 24px 20px;
  }
}
</style>
