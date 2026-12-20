<template>
  <!-- 设计卡片 -->
  <el-card class="design-card" :class="{ 'design-card--list': viewMode === 'list', 'design-card--summary': summaryOnly, 'design-card--management': management }" shadow="hover">
    <template v-if="!management" #header>
      <div class="card-header">
        <div class="title-row">
          <input
            v-if="renaming"
            ref="renameInput"
            v-model="renameDraft"
            class="title-input"
            type="text"
            :disabled="renameSaving"
            :aria-label="design.name"
            @click.stop
            @dblclick.stop
            @keydown.enter.prevent="submitRename"
            @keydown.esc.prevent="cancelRename"
            @blur="submitRename"
          />
          <RouterLink v-else-if="summaryOnly" class="title" :to="detailsUrl">{{ design.name }}</RouterLink>
          <span v-else class="title" :title="design.name" @dblclick.stop="startRename">{{ design.name }}</span>
          <el-tooltip
            v-if="hasNewRelease || isMerchantUser || isAdminUser"
            :content="!hasNewRelease && !isPublished && design.designStatus === 'rejected' && design.reviewComment ? design.reviewComment : publicationText"
            placement="top"
          >
            <span
              class="status-dot"
              :style="{ backgroundColor: publicationColor }"
              role="img"
              :aria-label="publicationText"
            />
          </el-tooltip>
        </div>
        <div v-if="!summaryOnly && viewMode === 'list'" class="list-subtitle">
          <span v-if="showCreator">{{ creatorName }}</span>
          <span v-if="paymentMethodLabel">{{ paymentMethodLabel }}</span>
          <span v-if="canManageAppDetails" class="list-design-uid" :title="design.designUid">{{ design.designUid }}</span>
          <span v-else>{{ t('card.lastUpdated') }}: {{ lastUpdatedText }}</span>
        </div>
      </div>
    </template>
    <div class="design-info">
      <component :is="summaryOnly ? RouterLink : 'div'" v-if="!management" :data-onboarding="summaryOnly && isGuidedDesign(design.designUid) ? 'detail' : undefined" class="design-background" :to="summaryOnly ? detailsUrl : undefined">
        <el-popover
          v-if="viewMode === 'list' && designImageUrl"
          trigger="hover"
          placement="right"
          :width="336"
          :show-after="120"
          :hide-after="0"
          :teleported="true"
          :popper-style="{ maxWidth: 'calc(100vw - 24px)', padding: '8px' }"
        >
          <template #reference>
            <img :src="designImageUrl" :alt="design.name" class="background-image list-preview-trigger" />
          </template>
          <img :src="designImageUrl" :alt="design.name" class="design-hover-preview" />
        </el-popover>
        <img
          v-else-if="designImageUrl"
          :src="designImageUrl"
          :alt="design.name"
          class="background-image"
        />
        <div v-else class="placeholder-circle"></div>
        <div v-if="viewMode !== 'list' && (showCreator || paymentMethodLabel)" class="card-badges">
          <span v-if="paymentMethodLabel" class="payment-badge" :title="paymentMethodLabel">{{ paymentMethodLabel }}</span>
          <span v-if="showCreator" class="creator-badge">{{ creatorName }}</span>
        </div>
      </component>
      <Teleport :to="informationTarget || 'body'" :disabled="!management">
      <div v-if="!summaryOnly && !management" class="design-details" :class="{ 'management-information': management }">
        <h2 v-if="management">Application information</h2>
        <div v-if="management" class="management-status">
          <span>{{ t('project.status') }}: </span><strong :style="{ color: statusColor }">{{ statusText }}</strong>
          <p v-if="design.designStatus === 'rejected' && design.reviewComment">{{ design.reviewComment }}</p>
        </div>
        <div v-if="viewMode === 'list'" class="details-heading">
          <span v-if="isMerchantUser || isAdminUser" class="list-status" :style="{ color: statusColor }" :title="design.designStatus === 'rejected' && design.reviewComment ? design.reviewComment : statusText">{{ statusText }}</span>
        </div>
      <div class="meta">
       
        <div v-if="design.product?.appId" class="product-meta">
           <span v-if="canManageAppDetails" class="app-id"><span class="meta-label">{{ t('card.appId') }}: </span>{{ design.product?.appId }}</span>
           <div v-if="isAdminUser" class="store-weight-editor">
             <span>{{ t('card.storeWeight') }}</span>
             <el-input-number
               v-model="storeWeightDraft"
               :aria-label="t('card.storeWeight')"
               :min="MIN_STORE_WEIGHT"
               :max="MAX_STORE_WEIGHT"
               :step="1"
               :precision="0"
               :disabled="storeWeightSaving"
               size="small"
               controls-position="right"
               @blur="submitStoreWeight"
               @keyup.enter="submitStoreWeight"
             />
           </div>
           <div class="app-ops-entry" :class="{ 'is-locked': !canViewAppOperations }">
            <div class="score-pill">
              <span class="score-label">{{ t('card.score') }}</span>
              <span class="score-value">{{ appScoreTotalText }}</span>
            </div>
            <el-tooltip v-if="!management" :content="t('card.openOperations')" placement="top">
              <button class="ops-icon-btn" type="button" @click.stop="goToOperations">
                <Icon icon="material-symbols:trending-up-rounded" />
              </button>
            </el-tooltip>
          </div>
        </div>
        <div v-if="canViewBusinessMetrics && design.product" class="business-metrics-row">
          <span class="business-metric">
            <Icon icon="material-symbols:download-rounded" />
            <span>{{ t('meter.downloads') }}: {{ downloadCountText }}</span>
          </span>
          <span class="business-metric">
            <Icon icon="material-symbols:shopping-bag-outline-rounded" />
            <span>{{ t('meter.orders') }}: {{ orderCountText }}</span>
          </span>
        </div>
        
        <span v-if="canManageAppDetails && viewMode !== 'list'">{{ t('card.design') }}: {{ design.designUid }}</span>
        <!-- 显示最后一次设计更新时间 -->
        <div v-if="canManageAppDetails" class="last-go-live-row updated-cell">
          <span><span class="meta-label">{{ t('card.lastUpdated') }}: </span>{{ lastUpdatedText }}</span>
        </div>
        <div v-if="canManageAppDetails && hasDownloadablePackage" class="last-go-live-row packaged-cell">
          <span><span class="meta-label">{{ t('card.lastPackage') }}: </span>{{ lastPackageTimeText }}</span>
        </div>
        <div v-if="canManageAppDetails" class="last-go-live-row published-cell">
          <span><span class="meta-label">{{ t('card.lastGoLive') }}: </span>{{ lastGoLiveText }}</span>
          <el-tooltip v-if="hasNewRelease" :content="t('card.newRelease')" placement="top">
            <span class="new-release-indicator" role="img" :aria-label="t('card.newRelease')">
              <span class="dot"></span>
            </span>
          </el-tooltip>
        </div>
        <div class="package-info" v-if="packageRows.length">
          <div
            v-for="row in packageRows"
            :key="row.key"
            class="package-info-item"
            :class="`package-${row.tone}`"
          >
            <strong>{{ row.label }}:</strong>
            <span v-if="row.releaseVersion" class="package-version">{{ row.releaseVersion }}</span>
            <span class="package-rank" :class="{ 'packaging-progress': row.isPackaging }">
              {{ row.value }}<span v-if="row.isPackaging" class="ellipsis">...</span>
            </span>
            <span v-if="row.timing" class="package-timing">{{ row.timing }}</span>
            <el-tooltip
              v-if="!management && row.canViewBuildLog"
              :content="t('editDesign.viewBuildLog')"
              placement="top"
            >
              <button class="package-icon-btn" type="button" @click.stop="openBuildLog(row.logId)">
                <Icon icon="material-symbols:article-outline-rounded" />
              </button>
            </el-tooltip>
            <el-tooltip
              v-if="!management && showPackageDownload && row.canDownload"
              :content="t('editDesign.downloadPackage')"
              placement="top"
            >
              <button class="package-icon-btn" type="button" @click.stop="downloadPackage(row.key)">
                <el-icon><Download /></el-icon>
              </button>
            </el-tooltip>
          </div>
        </div>
      </div>
      </div>
      <section v-if="management" class="management-information">
        <header class="record-heading"><h2>{{ t('faceDetail.versionDistribution') }}</h2><span class="review-state" :style="{ color: statusColor }">{{ statusText }}</span></header>
        <p v-if="design.designStatus === 'rejected' && design.reviewComment" class="review-comment">{{ design.reviewComment }}</p>
        <dl class="record-grid">
          <div><dt>{{ t('card.lastUpdated') }}</dt><dd>{{ lastUpdatedText }}</dd></div>
          <div><dt>{{ t('card.lastGoLive') }}</dt><dd>{{ lastGoLiveText }}</dd></div>
          <div v-if="hasDownloadablePackage"><dt>{{ t('card.lastPackage') }}</dt><dd>{{ lastPackageTimeText }} <span v-if="hasNewRelease" class="new-release-label">{{ t('card.newRelease') }}</span></dd></div>
          <div v-if="packageRows.length"><dt>{{ t('faceDetail.buildStatus') }}</dt><dd class="package-info"><span v-for="row in packageRows" :key="row.key" class="package-state" :class="`package-${row.tone}`">{{ row.label }} · {{ row.value }}<span v-if="row.timing" class="package-timing">{{ row.timing }}</span></span></dd></div>
        </dl>
        <div v-if="design.product" class="record-business">
          <span v-if="canViewBusinessMetrics">{{ t('meter.orders') }} <strong>{{ orderCountText }}</strong></span>
          <span>{{ t('card.score') }} <strong>{{ appScoreTotalText }}</strong></span>
          <div v-if="isAdminUser" class="store-weight-editor"><span>{{ t('card.storeWeight') }}</span><el-input-number v-model="storeWeightDraft" :aria-label="t('card.storeWeight')" :min="MIN_STORE_WEIGHT" :max="MAX_STORE_WEIGHT" :step="1" :precision="0" :disabled="storeWeightSaving" size="small" controls-position="right" @blur="submitStoreWeight" @keyup.enter="submitStoreWeight" /></div>
        </div>
        <details class="record-identifiers"><summary>{{ t('faceDetail.designReference') }}</summary><code>{{ design.designUid }}</code><span v-if="design.product?.appId">App #{{ design.product.appId }}</span></details>
      </section>
      </Teleport>
      <div v-if="summaryOnly" class="summary-meta">
        <div v-if="(isAdminUser && design.product?.appId) || (canViewBusinessMetrics && design.product) || (isAdminUser && canDeleteCurrentAction)" class="summary-downloads-row">
          <span v-if="isAdminUser && design.product?.appId" class="app-id">{{ t('card.appId') }}: {{ design.product.appId }}</span>
          <span v-if="canViewBusinessMetrics && design.product" class="summary-downloads">{{ t('meter.downloads') }}: {{ downloadCountText }}</span>
          <button v-if="isAdminUser && canDeleteCurrentAction" class="delete-action summary-delete-action" type="button" :aria-label="t('common.delete')" :title="t('common.delete')" :disabled="loadingStates.delete.has(design.id)" @click.stop="emit('delete', design)">
            <el-icon><Delete /></el-icon>
          </button>
        </div>
        <div v-if="packageRows.length" class="package-info">
          <div v-for="row in packageRows" :key="row.key" class="package-info-item" :class="`package-${row.tone}`">
            <strong>{{ row.label }}:</strong>
            <span v-if="row.releaseVersion" class="package-version">{{ row.releaseVersion }}</span>
            <span class="package-rank" :class="{ 'packaging-progress': row.isPackaging }">{{ row.value }}<span v-if="row.isPackaging" class="ellipsis">...</span></span>
            <span v-if="row.timing" class="package-timing">{{ row.timing }}</span>
            <a v-if="showPackageDownload && row.canDownload" :href="row.downloadUrl" @click="trackConversion('download_start', userStore.token || '', design.product?.id)" :aria-label="`${row.label} · ${t('editDesign.downloadPackage')}`" class="package-icon-btn" target="_blank" rel="noopener noreferrer" download><el-icon><Download /></el-icon></a>
            <button v-if="row.canViewBuildLog" class="package-icon-btn" type="button" :aria-label="`${row.label} · ${t('editDesign.viewBuildLog')}`" @click.stop="openBuildLog(row.logId)"><Icon icon="material-symbols:article-outline-rounded" /></button>
          </div>
        </div>
      </div>
      <div v-else class="actions-bar">
        <el-button v-if="canEditCurrentDesign" class="primary-edit-action studio-edit-button" type="default" size="small" @click="emit('open', design)">
          <Icon icon="material-symbols:edit-outline" aria-hidden="true" />
          {{ t('card.edit') }}
        </el-button>
        <section v-if="management" class="action-group action-group-build permanent-build-actions">
          <div class="action-group-title">{{ t('card.buildActions') }}</div>
          <div class="action-group-actions">
            <el-tooltip
              :content="buildPrgDisabledTooltip"
              placement="top"
              :disabled="!buildPrgDisabledTooltip"
            >
              <span class="build-prg-tooltip-trigger">
                <el-button
                  size="small"
                  class="prg-build-action"
                  data-onboarding="build"
                  :disabled="prgCardAction !== 'build'"
                  @click="closeActions(); emit('build-prg', design)"
                  :loading="loadingStates.prgBuild.has(design.id)"
                >
                  <span class="build-action-label"><el-icon><Box /></el-icon>{{ t('card.buildPrg') }}</span>
                  <span v-if="prgBuildOutdated" class="build-version-hint">
                    {{ t('card.newBuildVersionHint', { version: latestBuildVersion ?? '' }) }}
                  </span>
                </el-button>
              </span>
            </el-tooltip>
            <el-button v-if="canBuildIq" class="iq-build-action" :disabled="!showBuildIqButton" size="small" @click="closeActions(); emit('submit', design)" :loading="loadingStates.submit.has(design.id)">
              <span class="iq-build-label"><el-icon><Box /></el-icon>{{ t('card.buildIq') }}</span>
              <span v-if="iqBuildOutdated" class="build-version-hint iq-build-version-hint">
                {{ t('card.newBuildVersionHint', { version: latestBuildVersion ?? '' }) }}
              </span>
            </el-button>
          </div>
          <details v-if="studioCode" :key="studioCode" class="studio-qr">
            <summary><Icon icon="material-symbols:qr-code-2" /> {{ locale.startsWith('zh') ? 'iOS 扫码安装' : 'Install with iOS' }}</summary>
            <QrcodeVue :value="studioCode" :size="216" :margin="4" level="M" render-as="svg" />
            <strong>PRG · {{ currentDeviceId }}</strong>
            <p>{{ locale.startsWith('zh') ? '在 Wristo iOS 的「设备 → 快捷安装」扫描，核对手表后通过蓝牙发送。' : 'In Wristo for iOS, open Devices → Quick install. Scan, verify the watch and send via Bluetooth.' }}</p>
          </details>
          <div v-if="packageRows.length" class="build-task-status" role="status" aria-live="polite">
            <div v-for="row in packageRows" :key="row.key" class="build-task-row" :class="`package-${row.tone}`">
              <strong>{{ row.label }}</strong>
              <span v-if="row.releaseVersion" class="package-version">{{ row.releaseVersion }}</span>
              <span class="package-rank">{{ row.value }}</span>
              <span v-if="row.timing" class="package-timing">{{ row.timing }}</span>
              <el-button
                v-if="row.canViewBuildLog"
                class="build-task-log"
                size="small"
                :aria-label="`${row.label} · ${t('editDesign.viewBuildLog')}`"
                @click.stop="openBuildLog(row.logId)"
              >
                {{ t('editDesign.viewBuildLog') }}
              </el-button>
              <el-button
                v-if="showPackageDownload && row.canDownload && row.tone === 'ready'"
                :data-onboarding="row.key === 'prg' ? 'download' : undefined"
                class="build-task-download"
                size="small"
                :aria-label="`${row.label} · ${t('editDesign.downloadPackage')}`"
                @click.stop="downloadPackage(row.key)"
              >
                <el-icon><Download /></el-icon>
                {{ t('common.download') }}
              </el-button>
              <el-tooltip
                v-if="row.key === 'prg' && showPreviewPrgButton"
                :content="t('card.previewInSimulator')"
                placement="top"
              >
                <el-button
                  class="build-task-preview"
                  size="small"
                  :aria-label="t('card.previewInSimulator')"
                  :loading="loadingStates.previewPrg.has(design.id)"
                  @click.stop="closeActions(); emit('preview-prg', design)"
                >
                  <Icon icon="material-symbols:play-circle-outline-rounded" />
                </el-button>
              </el-tooltip>
              <el-tooltip
                v-if="row.key === 'iq' && showPublishButton"
                :content="t('card.publish')"
                placement="top"
              >
                <el-button
                  class="build-task-publish"
                  size="small"
                  :aria-label="t('card.publish')"
                  @click.stop="closeActions(); router.push({ path: detailsUrl, query: { section: 'distribution' } })"
                >
                  <el-icon><Upload /></el-icon>
                </el-button>
              </el-tooltip>
              <el-tooltip
                v-if="(row.key === 'prg' ? prgCardAction : iqCancellationAction) === 'cancel'"
                :content="t(row.key === 'iq' ? 'card.cancelIqBuild' : 'card.cancelPrgBuild')"
                placement="top"
                :show-after="400"
              >
                <button
                  class="build-task-cancel"
                  type="button"
                  :aria-label="t(row.key === 'iq' ? 'card.cancelIqBuild' : 'card.cancelPrgBuild')"
                  @click.stop="cancelBuild(row.key)"
                ><Icon icon="material-symbols:close-rounded" aria-hidden="true" /></button>
              </el-tooltip>
            </div>
          </div>
        </section>
        <component :is="management ? InlineActions : ElPopover"
          v-model:visible="actionsExpanded"
          @mouseenter="management && prepareActions()"
          @focusin="management && prepareActions()"
          placement="bottom-end"
          trigger="click"
          :teleported="true"
          :width="actionsPopoverWidth"
          popper-class="design-card-actions-popover"
          @show="prepareActions"
        >
          <template #reference>
            <button
              class="actions-toggle"
              type="button"
              :aria-expanded="actionsExpanded"
              :aria-controls="actionsPanelId"
            >
              <span>{{ t('card.actions') }}</span>
              <el-icon class="actions-toggle-icon" :class="{ 'is-expanded': actionsExpanded }"><ArrowDown /></el-icon>
            </button>
          </template>
          <div :id="actionsPanelId" class="actions-panel">
            <div class="actions-panel-grid">
            <section v-if="!management && hasPreviewActions" class="action-group action-group-preview">
              <div class="action-group-title">{{ t('card.previewActions') }}</div>
              <div class="action-group-actions">
                <el-button
                  v-if="showPreviewPrgButton"
                  size="small"
                  @click="closeActions(); emit('preview-prg', design)"
                  :loading="loadingStates.previewPrg.has(design.id)"
                >
                  <Icon icon="material-symbols:play-circle-outline-rounded" />
                  {{ t('card.previewInSimulator') }}
                </el-button>
              </div>
            </section>

            <section v-if="!management" class="action-group action-group-build">
              <div class="action-group-title">{{ t('card.buildActions') }}</div>
              <div class="action-group-actions">
                <el-tooltip
                  :content="buildPrgDisabledTooltip"
                  placement="top"
                  :disabled="!buildPrgDisabledTooltip"
                >
                  <span class="build-prg-tooltip-trigger">
                    <el-button
                      size="small"
                      data-onboarding="build"
                  :disabled="prgCardAction !== 'build'"
                      @click="closeActions(); emit('build-prg', design)"
                      :loading="loadingStates.prgBuild.has(design.id)"
                    >
                      <el-icon><Box /></el-icon>
                      {{ t('card.buildPrg') }}
                    </el-button>
                  </span>
                </el-tooltip>
                <el-button v-if="prgCardAction === 'cancel'" size="small" type="danger" plain @click="closeActions(); emit('cancel-prg', design)">
                  {{ t('card.cancelPrgBuild') }}
                </el-button>
                <el-button v-else-if="prgCardAction === 'cancelling'" size="small" disabled loading>
                  {{ t('card.cancellingPrgBuild') }}
                </el-button>
                <el-button v-if="iqCancellationAction === 'cancel'" size="small" type="danger" plain @click="cancelBuild('iq')">
                  {{ t('card.cancelIqBuild') }}
                </el-button>
                <el-button v-else-if="iqCancellationAction === 'cancelling'" size="small" disabled loading>
                  {{ t('card.cancellingPrgBuild') }}
                </el-button>
                <el-button v-if="showBuildIqButton" size="small" @click="closeActions(); emit('submit', design)" :loading="loadingStates.submit.has(design.id)">
                  <el-icon><Box /></el-icon>
                  {{ t('card.buildIq') }}
                </el-button>
              </div>
            </section>

            <section v-if="!management && hasReleaseActions" class="action-group action-group-release">
              <div class="action-group-title">{{ t('card.releaseActions') }}</div>
              <div class="action-group-actions">
                <el-button v-if="showPublishButton" size="small" @click="closeActions(); router.push({ path: detailsUrl, query: { section: 'distribution' } })">
                  <el-icon><Upload /></el-icon>
                  {{ t('card.publish') }}
                </el-button>
              </div>
            </section>

            <section v-if="management && packageRows.some(row => row.canViewBuildLog)" class="action-group">
              <div class="action-group-title">Packages</div>
              <div class="action-group-actions">
                <template v-for="row in packageRows" :key="row.key">
                  <el-button v-if="row.canViewBuildLog" size="small" @click="openBuildLog(row.logId)">{{ row.label }} · {{ t('editDesign.viewBuildLog') }}</el-button>
                </template>
              </div>
            </section>
            <section class="action-group action-group-manage">
              <div class="action-group-title">{{ t('card.manageActions') }}</div>
              <div class="action-group-actions">
                <el-button size="small" @click="closeActions(); emit('copy', design)" :loading="loadingStates.copy.has(design.id)">
                  <el-icon><DocumentCopy /></el-icon>
                  {{ t('card.duplicate') }}
                </el-button>
                <el-button v-if="isAdminUser && appId" size="small" @click="closeActions(); emit('transfer-owner', design)">
                  <el-icon><Switch /></el-icon>
                  {{ t('card.transferOwner.action') }}
                </el-button>
                <el-button v-if="canDeleteCurrentAction" class="delete-action" type="danger" plain size="small" @click="closeActions(); emit('delete', design)">
                  <el-icon><Delete /></el-icon>
                  {{ t('common.delete') }}
                </el-button>
                <el-button v-if="management && appId" size="small" @click="goToOperations">
                  <el-icon><Icon icon="material-symbols:trending-up-rounded" /></el-icon>
                  {{ t('card.openOperations') }}
                </el-button>
              </div>
            </section>
            </div>
          </div>
        </component>
      </div>
    </div>
  </el-card>

  <el-drawer
    v-model="operationsDrawerVisible"
    append-to-body
    :z-index="4000"
    :title="t('card.appOperations')"
    direction="rtl"
    size="min(1100px, 92vw)"
    destroy-on-close
  >
    <AppDetail v-if="operationsDrawerVisible && appId" :app-id="appId" />
  </el-drawer>
</template>

<script setup lang="ts" generic="T extends DesignListItem">
import { isGuidedDesign } from '@/features/onboarding/progress'
import { useNow } from '@vueuse/core'
import { packagingTimeText } from './packagingTime'
import { trackConversion } from '@/utils/studioConversion'
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { loadAppBuildVersion } from '@/api/wristo/platformVersions'
import { isOlderBuildVersion } from '@/utils/buildVersion'
import { RouterLink, useRouter } from 'vue-router'
import dayjs from 'dayjs'
import { ElMessageBox, ElPopover } from 'element-plus'
import type { DesignListItem, DesignListTask } from '@/types/api/design'
import { ArrowDown, Box, Delete, DocumentCopy, Download, Switch, Upload } from '@element-plus/icons-vue'
import { Icon } from '@iconify/vue'
import InlineActions from './InlineActions.vue'
import AppDetail from '@/views/meter/AppDetail.vue'
import QrcodeVue from 'qrcode.vue'
import { useI18n } from '@/i18n'
import { useUserStore } from '@/stores/user'
import {
  getPrgBuildDisabledReason,
  getPrgCardAction,
  getIqCancellationAction,
  shouldShowBuildIqButton,
  shouldShowBuildLog,
  shouldShowPublishButton,
  shouldShowPreviewPrgButton,
} from './designCardActions'
import {
  MAX_STORE_WEIGHT,
  MIN_STORE_WEIGHT,
  normalizeStoreWeight,
  shouldSubmitStoreWeight,
} from './designCardStoreWeight'
import { resolveDesignRename } from './designCardRename'

interface LoadingStates {
  submit: Set<number>
  copy: Set<number>
  delete: Set<number>
  favorite: Set<number>
  prgBuild: Set<number>
  previewPrg: Set<number>
}

const props = withDefaults(defineProps<{
  design: T
  summaryOnly?: boolean
  management?: boolean
  informationTarget?: HTMLElement
  viewMode?: 'list' | 'grid'
  isMerchantUser: boolean
  isAdminUser: boolean
  canDeleteDesign: boolean
  showCreator: boolean
  showPaymentMethod?: boolean
  loadingStates: LoadingStates
  currentUserId: number | null
  statusText: string
  statusColor: string
  lastGoLiveText: string
  creatorName: string
  designImageUrl: string
  hasNewRelease: boolean
  hasDownloadablePackage: boolean
  showPackageDownload?: boolean
  showPrgPreview?: boolean
  storeWeightSaving?: boolean
  renameSaving?: boolean
  allowRename?: boolean
  nowMs?: number
}>(), { showPaymentMethod: true })

const emit = defineEmits<{
  (e: 'delete', design: T): void
  (e: 'open', design: T): void
  (e: 'copy', design: T): void
  (e: 'build-prg', design: T): void
  (e: 'cancel-prg', design: T): void
  (e: 'cancel-iq', design: T): void
  (e: 'prepare-preview-prg', design: T): void
  (e: 'preview-prg', design: T): void
  (e: 'run-prg', design: T): void
  (e: 'submit', design: T): void
  (e: 'download-package', design: T): void
  (e: 'transfer-owner', design: T): void
  (e: 'update-store-weight', design: T, storeWeight: number): void
  (e: 'rename', design: T, name: string): void
}>()

const { t, locale } = useI18n()
const router = useRouter()
const userStore = useUserStore()
const currentDeviceId = computed(() => userStore.userInfo?.device?.deviceId || '')
const inactiveMembershipStatuses = new Set(['2', '3', '4', 'canceled', 'cancelled', 'past_due', 'paused'])

const detailsUrl = computed(() => props.design.product?.appId ? `/faces/${props.design.product.appId}` : `/designs/${encodeURIComponent(props.design.designUid)}`)
const design = computed(() => props.design)
const isMerchantUser = computed(() => props.isMerchantUser)
const isAdminUser = computed(() => props.isAdminUser)
const canManageAppDetails = computed(() => isMerchantUser.value || isAdminUser.value)
const canDeleteDesign = computed(() => props.canDeleteDesign)
const canDeleteCurrentDesign = computed(() => !design.value.product?.lastGoLive)
const canDeleteCurrentAction = computed(() => {
  return canDeleteDesign.value
    && canDeleteCurrentDesign.value
    && (isAdminUser.value || design.value.user?.id === currentUserId.value)
})
const showCreator = computed(() => props.showCreator)
const loadingStates = computed(() => props.loadingStates)
const currentUserId = computed(() => props.currentUserId)
const statusText = computed(() => props.statusText)
const statusColor = computed(() => props.statusColor)
const isPublished = computed(() => design.value.product?.status === 1 && !!(design.value.product.latestPublishedAt ?? design.value.product.lastGoLive))
const publicationText = computed(() => props.hasNewRelease ? t('card.unpublishedRelease') : isPublished.value ? t('status.published') : statusText.value)
const publicationColor = computed(() => props.hasNewRelease ? '#f56c6c' : isPublished.value ? '#67C23A' : statusColor.value)

const lastGoLiveText = computed(() => props.lastGoLiveText)
const creatorName = computed(() => props.creatorName)
const paymentMethodLabel = computed(() => {
  if (props.showPaymentMethod === false) return ''
  const payment = props.design.product?.payment
  switch (payment?.paymentMethod) {
    case 'free': return t('payment.free')
    case 'wpay': return 'WPay'
    case 'garmin': return t('payment.garminOfficial')
    default: return payment?.paymentMethodDesc || payment?.paymentMethod || ''
  }
})
const designImageUrl = computed(() => props.designImageUrl)
const hasNewRelease = computed(() => props.hasNewRelease)
const hasDownloadablePackage = computed(() => props.hasDownloadablePackage)
const showPackageDownload = computed(() => props.showPackageDownload !== false)
const showPrgPreview = computed(() => props.showPrgPreview !== false)
const storeWeightSaving = computed(() => props.storeWeightSaving === true)
const renameSaving = computed(() => props.renameSaving === true)
const allowRename = computed(() => props.allowRename === true)
const renaming = ref(false)
const renameDraft = ref('')
const renameInput = ref<HTMLInputElement | null>(null)
const persistedStoreWeight = computed(() => normalizeStoreWeight(design.value.product?.storeWeight))
const storeWeightDraft = ref(persistedStoreWeight.value)
const pendingStoreWeight = ref<number | null>(null)

watch(persistedStoreWeight, (value) => {
  storeWeightDraft.value = value
  pendingStoreWeight.value = null
})

watch(storeWeightSaving, (saving, wasSaving) => {
  if (wasSaving && !saving) {
    storeWeightDraft.value = persistedStoreWeight.value
    pendingStoreWeight.value = null
  }
})

const submitStoreWeight = () => {
  if (storeWeightSaving.value) return
  const nextValue = normalizeStoreWeight(storeWeightDraft.value)
  storeWeightDraft.value = nextValue
  if (!shouldSubmitStoreWeight(nextValue, persistedStoreWeight.value, pendingStoreWeight.value)) return

  pendingStoreWeight.value = nextValue
  emit('update-store-weight', design.value, nextValue)
}
const canEditCurrentDesign = computed(() => {
  return isAdminUser.value || currentUserId.value === 1 || design.value.user?.id === currentUserId.value
})

const startRename = async () => {
  if (!allowRename.value || !canEditCurrentDesign.value || renameSaving.value) return
  renameDraft.value = design.value.name
  renaming.value = true
  await nextTick()
  renameInput.value?.focus()
  renameInput.value?.select()
}

const cancelRename = () => {
  renameDraft.value = design.value.name
  renaming.value = false
}

const submitRename = () => {
  if (!renaming.value || renameSaving.value) return
  const resolution = resolveDesignRename(renameDraft.value, design.value.name)
  renaming.value = false
  renameDraft.value = resolution.name
  if (resolution.action === 'submit') {
    emit('rename', design.value, resolution.name)
  }
}

const appId = computed(() => {
  const id = (design.value.product as any)?.appId
  return typeof id === 'number' && Number.isFinite(id) ? id : null
})

const operationsDrawerVisible = ref(false)
const actionsExpanded = ref(false)
const actionsPanelId = computed(() => `design-actions-${design.value.id}`)
const actionsPopoverWidth = 'min(420px, calc(100vw - 24px))'
const closeActions = () => {
  actionsExpanded.value = false
}
const prepareActions = () => {
  if (showPreviewPrgButton.value) {
    emit('prepare-preview-prg', design.value)
  }
}
const hasMonthlyOrAnnualMembership = computed(() => {
  const membership = userStore.studioMembership
  const level = String(membership?.level || '').trim().toLowerCase()
  if (level !== 'monthly' && level !== 'annual') return false
  const status = String(membership?.status || '').trim().toLowerCase()
  return !inactiveMembershipStatuses.has(status)
})
const canViewAppOperations = computed(() => {
  return isMerchantUser.value || isAdminUser.value || hasMonthlyOrAnnualMembership.value
})
const canViewBusinessMetrics = computed(() => isMerchantUser.value || isAdminUser.value)

const formatCount = (value: unknown) => {
  const count = Number(value ?? 0)
  return Number.isFinite(count) ? Math.max(0, count).toLocaleString() : '0'
}

const downloadCountText = computed(() => formatCount(design.value.product?.download))
const orderCountText = computed(() => formatCount(design.value.product?.purchase))

const appScoreTotal = computed(() => {
  const rawScore = design.value.product?.score as unknown
  const rawTotal = typeof rawScore === 'object' && rawScore !== null
    ? (rawScore as { total?: number }).total
    : rawScore
  const total = Number(rawTotal)
  return Number.isFinite(total) ? total : null
})

const appScoreTotalText = computed(() => {
  if (!canViewAppOperations.value) return '--'
  if (appScoreTotal.value === null) return '-'
  return appScoreTotal.value.toFixed(4)
})

const goToOperations = async () => {
  if (!appId.value) return
  if (!canViewAppOperations.value) {
    try {
      await ElMessageBox.confirm(t('card.operationsRequiresPremium'), t('membership.title'), {
        type: 'warning',
        confirmButtonText: t('membership.upgrade'),
        cancelButtonText: t('common.cancel'),
      })
      router.push('/pricing')
    } catch {
      // User canceled the upgrade prompt.
    }
    return
  }
  operationsDrawerVisible.value = true
}

const prgCardAction = computed(() => getPrgCardAction(
  design.value.product,
  design.value.updatedAt,
  currentDeviceId.value,
  props.nowMs ?? Date.now(),
))
const iqCancellationAction = computed(() => getIqCancellationAction(design.value.product, props.nowMs ?? Date.now()))
const cancelBuild = (type: 'prg' | 'iq') => {
  closeActions()
  if (type === 'iq') emit('cancel-iq', design.value)
  else emit('cancel-prg', design.value)
}
const buildPrgDisabledTooltip = computed(() => {
  const reason = getPrgBuildDisabledReason(
    design.value.product,
    design.value.updatedAt,
    currentDeviceId.value,
    props.nowMs ?? Date.now(),
  )
  if (!reason) return ''
  const keys = {
    queued: 'card.buildPrgDisabledQueued',
    building: 'card.buildPrgDisabledBuilding',
    cancelling: 'card.buildPrgDisabledCancelling',
    cooldown: 'card.buildPrgDisabledCooldown',
  } as const
  return t(keys[reason])
})
const canBuildIq = computed(() => isAdminUser.value || (
  currentUserId.value != null
  && design.value.user?.id != null
  && String(design.value.user.id) === String(currentUserId.value)
))
const canViewBuildLogs = computed(() => canBuildIq.value || isMerchantUser.value)
const showBuildIqButton = computed(() => {
  return canBuildIq.value && shouldShowBuildIqButton(design.value.product)
})

const showPreviewPrgButton = computed(() => {
  return showPrgPreview.value
    && shouldShowPreviewPrgButton(design.value.product, currentDeviceId.value)
})

const showPublishButton = computed(() => {
  return shouldShowPublishButton(design.value.product, isAdminUser.value)
})
watch(showPreviewPrgButton, (visible) => { if (props.management && visible) prepareActions() }, { immediate: true })
const hasPreviewActions = computed(() => showPreviewPrgButton.value)
const hasReleaseActions = computed(() => showPublishButton.value)

const lastPackageTimeText = computed(() => {
  const updatedAt = (design.value.product as any)?.release?.updatedAt as string | number | undefined
  if (!updatedAt) return t('common.unknown')
  return dayjs(updatedAt).format('YYYY-MM-DD HH:mm')
})

const lastUpdatedText = computed(() => {
  const updatedAt = design.value.updatedAt as string | number | undefined
  if (!updatedAt) return t('common.unknown')
  return dayjs(updatedAt).format('YYYY-MM-DD HH:mm')
})

const packageStatusText = (log?: DesignListTask) => {
  if (!log) return ''
  const status = String(log.packagingStatus || '').toLowerCase()
  if (status === 'completed' || status === 'complete') return t('card.packageCompleted')
  if (status === 'failed') return t('card.packageFailed')
  if (status === 'cancelled' || status === 'canceled') return t('card.packageCancelled')
  if (status === 'cancel_requested') return t('card.cancellingPrgBuild')
  const rank = log.rank
  if (status === 'processing' || (log.processingStartedAt && !log.processingFinishedAt) || rank === 0) return t('card.packaging')
  if (rank != null && rank > 0) return t('card.position', { rank })
  if (status === 'pending' || status === 'init') return t('card.packagePending')
  return log.packagingStatus || t('common.unknown')
}

const packageTone = (log?: DesignListTask, hasRelease = false) => {
  const status = String(log?.packagingStatus || '').toLowerCase()
  if (status === 'failed') return 'failed'
  if (status === 'complete' || status === 'completed') return 'ready'
  if (status === 'cancelled' || status === 'canceled') return 'neutral'
  if (log?.rank != null || ['init', 'pending', 'processing', 'cancel_requested'].includes(status)) return 'pending'
  if (hasRelease) return 'ready'
  return 'neutral'
}

const latestBuildVersion = ref<string | null>(null)
onMounted(async () => {
  if (props.management) latestBuildVersion.value = await loadAppBuildVersion()
})

const packagingClock = useNow({ interval: 10_000 })
const packageRows = computed(() => {
  const product = design.value.product
  if (!product) return []

  const rows: Array<{
    key: 'prg' | 'iq'
    label: string
    value: string
    releaseVersion?: string
    tone: string
    isPackaging: boolean
    timing: string
    logId?: number
    canViewBuildLog: boolean
    canDownload: boolean
    downloadUrl?: string
  }> = []

  const prgLog = product.prgPackagingLog
  const currentPrgLog = prgLog?.deviceId === currentDeviceId.value ? prgLog : undefined
  const prgRelease = product.prgRelease
  const currentPrgRelease = prgRelease?.deviceId === currentDeviceId.value ? prgRelease : undefined
  const prgReleaseUpdatedAt = currentPrgRelease?.updatedAt
  if (currentPrgLog || currentPrgRelease?.prgUrl) {
    const value = packageStatusText(currentPrgLog) || (prgReleaseUpdatedAt ? `${t('card.packageReady')} ${dayjs(prgReleaseUpdatedAt).format('MM-DD HH:mm')}` : t('card.packageReady'))
    rows.push({
      key: 'prg',
      timing: packagingTimeText(currentPrgLog, props.nowMs ?? packagingClock.value.getTime(), t),
      label: 'PRG',
      releaseVersion: currentPrgRelease?.releaseVersion,
      value,
      tone: packageTone(currentPrgLog, !!currentPrgRelease?.prgUrl),
      isPackaging: currentPrgLog?.rank === 0,
      logId: currentPrgLog?.id,
      canViewBuildLog: canViewBuildLogs.value && shouldShowBuildLog(currentPrgLog),
      canDownload: !!currentPrgRelease?.prgUrl,
      downloadUrl: currentPrgRelease?.prgUrl,
    })
  }

  if (props.management && currentDeviceId.value && !currentPrgLog && !currentPrgRelease?.prgUrl) {
    rows.push({
      key: 'prg', label: 'PRG', value: t('card.devicePrgMissing'),
      tone: 'neutral', isPackaging: false, timing: '',
      canViewBuildLog: false, canDownload: false,
    })
  }

  const iqLog = product.packagingLog
  const iqReleaseUpdatedAt = product.release?.updatedAt
  if (iqLog || product.release?.packageUrl) {
    const value = packageStatusText(iqLog) || (iqReleaseUpdatedAt ? `${t('card.packageReady')} ${dayjs(iqReleaseUpdatedAt).format('MM-DD HH:mm')}` : t('card.packageReady'))
    rows.push({
      key: 'iq',
      timing: packagingTimeText(iqLog, props.nowMs ?? packagingClock.value.getTime(), t),
      label: 'IQ',
      releaseVersion: product.release?.releaseVersion,
      value,
      tone: packageTone(iqLog, !!product.release?.packageUrl),
      isPackaging: iqLog?.rank === 0,
      logId: iqLog?.id,
      canViewBuildLog: canViewBuildLogs.value && shouldShowBuildLog(iqLog),
      canDownload: !!product.release?.packageUrl,
      downloadUrl: product.release?.packageUrl,
    })
  }

  return rows
})

const studioCode = computed(() => {
  const row = packageRows.value.find(item => item.key === 'prg')
  if (!props.management || !props.showPackageDownload || row?.tone !== 'ready' || !row.downloadUrl) return ''
  try {
    const url = new URL(row.downloadUrl, window.location.origin)
    const code = 'wristo-prg:v1:' + url.href
    return url.protocol === 'https:' && !url.username && !url.password && code.length <= 2300 ? code : ''
  } catch {
    return ''
  }
})

const prgBuildOutdated = computed(() => packageRows.value.some(row =>
  row.key === 'prg' && row.tone === 'ready' && isOlderBuildVersion(row.releaseVersion, latestBuildVersion.value),
))

const iqBuildOutdated = computed(() => packageRows.value.some(row =>
  row.key === 'iq' && row.tone === 'ready' && isOlderBuildVersion(row.releaseVersion, latestBuildVersion.value),
))

const openBuildLog = (logId?: number) => {
  if (!logId) return
  const target = router.resolve({
    name: 'PackagingBuildLog',
    params: { id: String(logId) },
  })
  window.open(target.href, '_blank', 'noopener,noreferrer')
}

const downloadPackage = (type: 'prg' | 'iq') => {
  if (type === 'prg') {
    emit('run-prg', design.value)
    return
  }
  emit('download-package', design.value)
}
</script>

<style scoped>
.build-task-status { display: grid; gap: 8px; margin-top: 12px; padding-top: 10px; border-top: 1px solid var(--studio-border); }
.action-group-actions :deep(.prg-build-action > span),
.action-group-actions :deep(.iq-build-action > span) { display: flex; align-items: center; flex-wrap: wrap; gap: 4px 10px; width: 100%; }
.build-action-label,
.iq-build-label { display: inline-flex; align-items: center; gap: 5px; flex-shrink: 0; }
.prg-build-action .build-version-hint,
.iq-build-action .iq-build-version-hint { flex: 1 1 120px; text-align: right; line-height: 1.5; font-weight: 400; }
.build-version-hint { flex-basis: 100%; color: var(--studio-text-muted); font-size: 11px; }
.package-timing { flex-basis: 100%; color: var(--el-text-color-secondary); font-size: 12px; font-weight: 400; line-height: 1.5; overflow-wrap: anywhere; }
.package-state .package-timing { display: block; }
.build-task-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; font-size: 12px; line-height: 1.5; }
.build-task-row .package-version {
  flex: 0 0 auto;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.package-rank { margin-left: auto; text-align: right; }
.build-task-cancel { display: inline-flex; align-items: center; justify-content: center; flex: 0 0 24px; width: 24px; height: 24px; margin: 0; padding: 0; border: 0; border-radius: 4px; background: transparent; color: var(--studio-text-muted, #858b96); font-size: 14px; cursor: pointer; }
.build-task-cancel:hover { background: var(--studio-surface-raised); color: var(--studio-text); }
.build-task-cancel:focus-visible { outline: 2px solid var(--studio-primary); outline-offset: 2px; }

.summary-meta { display: flex; flex-direction: column; align-items: stretch; gap: 2px; font-size: 12px; color: var(--studio-text-muted); padding-top: 4px; }
.title { text-decoration: none; color: inherit; }
.design-card--management { height: auto; }
.design-card--management .design-info, .design-card--management .actions-bar { display: flex; flex-direction: column; gap: 12px; }
.design-card--management .actions-panel-grid { grid-template-columns: 1fr; }
.design-card--management .primary-edit-action { width: 100%; }
.management-information { padding: 20px; margin-bottom: 16px; border: 1px solid var(--studio-border); border-radius: 12px; background: var(--studio-surface-raised); }
.management-status { margin-bottom: 12px; font-size: 13px; color: var(--studio-text-muted); }
.management-information h2 { margin: 0 0 16px; font-size: 18px; }
.management-information .meta { font-size: 13px; line-height: 1.8; overflow-wrap: anywhere; }

.design-card {
  border: 1px solid var(--studio-border);
  border-radius: var(--studio-radius-lg);
  transition: transform 0.18s ease, border-color 0.18s ease, box-shadow 0.18s ease;
  height: 100%;
  overflow: hidden;
  background: var(--studio-surface);
  box-shadow: var(--studio-shadow-sm);
  color: var(--studio-text);
}

.design-card :deep(.el-card__body) {
  padding: 10px;
}

.design-card :deep(.el-card__header) {
  padding: 10px 10px 8px;
  border-bottom: 1px solid var(--studio-border);
}

.design-card:hover {
  transform: translateY(-2px);
  border-color: var(--studio-primary);
  box-shadow: var(--studio-shadow-md);
}

.card-header {
  padding: 0 4px;
  position: relative;
}

.title-row {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 6px;
}

.title {
  font-size: 15px;
  font-weight: 800;
  color: var(--studio-text);
  line-height: 1.2;
  flex: 1 1 auto;
  min-width: 0; /* 允许在 flex 容器中收缩以便省略号生效 */
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.title-input {
  width: 100%;
  min-width: 0;
  border: 1px solid var(--studio-primary);
  border-radius: 6px;
  padding: 3px 6px;
  color: var(--studio-text);
  background: var(--studio-surface);
  font: inherit;
  font-size: 15px;
  font-weight: 800;
  line-height: 1.2;
  outline: none;
}

.app-ops-entry {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.app-ops-entry:not(:first-child) {
  margin-left: 20px;
}

.store-weight-editor {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 4px;
}

.store-weight-editor :deep(.el-input-number) {
  width: 92px;
}

.build-log-file-link {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  margin-left: 2px;
  color: var(--studio-primary);
  font-size: 14px;
  line-height: 1;
}

.build-log-file-link:hover {
  color: var(--studio-primary-hover);
}

.score-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: 9999px;
  background: var(--studio-surface-soft);
  border: 1px solid var(--studio-border);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.08);
}

:global(html[data-studio-theme='dark']) .score-pill {
  background: rgba(17, 24, 39, 0.52);
  border: 1px solid rgba(255, 255, 255, 0.12);
}

@media (prefers-color-scheme: dark) {
  .score-pill {
    background: rgba(17, 24, 39, 0.52);
    border: 1px solid rgba(255, 255, 255, 0.12);
  }
}

.score-pill.is-loading {
  opacity: 0.85;
}

.score-label {
  font-size: 11px;
  color: var(--studio-text-subtle);
}

.score-value {
  font-size: 12px;
  font-weight: 700;
  color: var(--studio-text);
  font-variant-numeric: tabular-nums;
}

.business-metrics-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin-top: 4px;
}

.business-metric {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  color: var(--studio-text-muted);
  font-variant-numeric: tabular-nums;
}

.business-metric :deep(svg) {
  width: 13px;
  height: 13px;
  flex: 0 0 auto;
  color: var(--studio-primary);
}

.ops-icon-btn {
  width: 32px;
  height: 32px;
  border-radius: var(--studio-radius-md);
  border: 1px solid var(--studio-border);
  background: var(--studio-surface);
  color: var(--studio-text-muted);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: transform 0.16s ease, box-shadow 0.16s ease, background-color 0.16s ease;
}

:global(html[data-studio-theme='dark']) .ops-icon-btn {
  background: rgba(17, 24, 39, 0.52);
  border: 1px solid rgba(255, 255, 255, 0.12);
}

@media (prefers-color-scheme: dark) {
  .ops-icon-btn {
    background: rgba(17, 24, 39, 0.52);
    border: 1px solid rgba(255, 255, 255, 0.12);
  }
}

.ops-icon-btn:hover {
  transform: translateY(-1px);
  color: var(--studio-primary);
  background: var(--studio-primary-soft);
  box-shadow: var(--studio-shadow-sm);
}

.app-ops-entry.is-locked .ops-icon-btn {
  color: var(--studio-text-subtle);
}

.ops-icon-btn :deep(svg) {
  width: 18px;
  height: 18px;
}

.status-dot {
  display: inline-block;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background-color: var(--el-color-info);
  box-shadow: 0 0 0 2px rgba(0, 0, 0, 0.06);
  margin-left: 6px;
  flex-shrink: 0;
}

.design-info {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 0;
}

.design-background {
  position: relative;
  width: 100%;
  padding-bottom: 100%;
  overflow: hidden;
  border-radius: var(--studio-radius-lg);
  background: var(--studio-surface-soft);
  box-shadow: inset 0 0 0 1px rgba(15, 23, 42, 0.05);
}

.background-image {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.list-preview-trigger {
  cursor: zoom-in;
}

.design-hover-preview {
  display: block;
  width: 100%;
  height: auto;
  aspect-ratio: 1;
  max-height: calc(100vh - 40px);
  object-fit: contain;
  border-radius: 8px;
}

.placeholder-circle {
  position: absolute;
  inset: 0;
  background: var(--studio-surface-soft);
}

.card-badges {
  position: absolute;
  top: 6px;
  right: 6px;
  left: 6px;
  display: flex;
  align-items: flex-start;
  justify-content: flex-end;
  gap: 4px;
}

.payment-badge {
  min-width: 0;
  max-width: 100%;
  margin-right: auto;
  padding: 2px 6px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  border-radius: 4px;
  background: var(--studio-surface-raised);
  color: var(--studio-text-muted);
  font-size: 11px;
  font-weight: 400;
  line-height: 16px;
}

.creator-badge {
  max-width: 100%;
  overflow-wrap: anywhere;
  background-color: rgba(0, 0, 0, 0.6);
  color: var(--color-white);
  padding: 4px 8px;
  border-radius: 4px;
  font-size: 12px;
  backdrop-filter: blur(3px);
}

:global(html[data-studio-theme='dark']) .creator-badge {
  background-color: rgba(255, 255, 255, 0.2);
}

@media (prefers-color-scheme: dark) {
  .creator-badge {
    background-color: rgba(255, 255, 255, 0.2);
  }
}

.meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 11px;
  color: var(--studio-text-subtle);
  border-top: 1px solid var(--studio-border);
  margin-top: 8px;
  padding-top: 8px;
  line-height: 1.45;
}

.last-go-live-row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.last-go-live-row .new-release-indicator {
  position: static;
  top: auto;
  right: auto;
  width: 10px;
  height: 10px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  margin-left: 2px;
}

.last-go-live-row .new-release-indicator .dot {
  width: 8px;
  height: 8px;
}

.new-release-indicator {
  position: absolute;
  top: 6px;
  right: 6px;
  width: 12px;
  height: 12px;
  border: none;
  background: transparent;
  padding: 0;
  cursor: pointer;
}

.new-release-indicator .dot {
  display: inline-block;
  width: 10px;
  height: 10px;
  background-color: var(--el-color-danger);
  border-radius: 50%;
  box-shadow: 0 0 0 2px rgba(255, 77, 79, 0.2);
}

.studio-qr { text-align: center; font-size: 13px; }
.studio-qr summary { cursor: pointer; color: var(--el-color-primary); padding: 8px; }
.studio-qr > svg { display: block; margin: 6px auto; max-width: 100%; height: auto; }
.studio-qr p { line-height: 1.5; margin: 6px auto 12px; max-width: 260px; }
.package-info-item {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px;
  min-width: 0;
  font-size: 11px;
  line-height: 1.35;
}

.package-info-item strong {
  flex: 0 0 auto;
}

.package-rank {
  min-width: 0;
  color: var(--studio-text-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.package-ready .package-rank {
  color: var(--el-color-success);
}

.package-pending .package-rank {
  color: var(--el-color-warning);
}

.package-failed .package-rank {
  color: var(--el-color-danger);
}

.package-icon-btn {
  flex: 0 0 auto;
  width: 18px;
  height: 18px;
  border: 0;
  border-radius: 4px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  font-size: 13px;
  color: var(--studio-primary);
  background: transparent;
  cursor: pointer;
}

.package-icon-btn:hover {
  background: var(--studio-surface-soft);
}

.packaging-progress .ellipsis {
  display: inline-block;
  width: 0ch;
  overflow: hidden;
  vertical-align: baseline;
  animation: dots 1.2s steps(4, end) infinite;
}

@keyframes dots {
  0% {
    width: 0ch;
  }
  33% {
    width: 1ch;
  }
  66% {
    width: 2ch;
  }
  100% {
    width: 3ch;
  }
}

.actions-bar {
  display: flex;
  align-items: stretch;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: nowrap;
  min-width: 0;
}

.actions-bar :deep(.el-button) {
  flex: 1 1 0;
  min-width: 0;
  min-height: 36px;
  margin: 0;
  font-size: 11px;
  font-weight: 700;
  border-radius: var(--studio-radius-md);
}

.primary-edit-action {
  color: var(--studio-text);
  background: var(--studio-surface);
  border-color: var(--studio-border);
}

.actions-toggle {
  flex: 1 1 0;
  min-width: 0;
  min-height: 36px;
  padding: 8px 12px;
  border: 1px solid var(--studio-border);
  border-radius: var(--studio-radius-md);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  color: var(--studio-text);
  background: var(--studio-surface-soft);
  font: inherit;
  font-size: 11px;
  font-weight: 800;
  cursor: pointer;
  transition: border-color 0.18s ease, background-color 0.18s ease, color 0.18s ease;
}

.actions-bar :deep(.el-popover__reference-wrapper) {
  display: flex;
  flex: 1 1 0;
  min-width: 0;
}

.actions-toggle:hover,
.actions-toggle[aria-expanded='true'] {
  color: var(--studio-primary);
  border-color: var(--studio-primary);
  background: var(--studio-primary-soft);
}

.actions-toggle-icon {
  flex: 0 0 auto;
  transition: transform 0.18s ease;
}

.actions-toggle-icon.is-expanded {
  transform: rotate(180deg);
}

.actions-panel {
  min-width: 0;
  padding: 2px;
}

.actions-panel-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 132px), 1fr));
  align-items: start;
  gap: 10px;
}

.action-group,
.action-group-actions,
.action-group-actions :deep(.el-button) {
  width: 100%;
  min-width: 0;
}

.action-group {
  padding: 9px;
  border: 1px solid var(--studio-border);
  border-radius: var(--studio-radius-md);
  background: var(--studio-surface);
}

.action-group-title {
  margin-bottom: 7px;
  color: var(--studio-text-subtle);
  font-size: 9px;
  font-weight: 900;
  letter-spacing: 0.1em;
  line-height: 1.2;
  text-transform: uppercase;
}

.action-group-actions {
  display: grid;
  gap: 6px;
}

.build-prg-tooltip-trigger {
  display: block;
  width: 100%;
}

.action-group-actions :deep(.el-button) {
  height: auto;
  min-height: 36px;
  margin: 0;
  padding: 7px 8px;
  justify-content: flex-start;
  white-space: normal;
  line-height: 1.25;
  text-align: left;
}

.action-group-actions :deep(.el-button > span) {
  min-width: 0;
  white-space: normal;
}

.action-group-actions :deep(.el-button .el-icon),
.action-group-actions :deep(.el-button svg) {
  flex: 0 0 auto;
}

@media (prefers-reduced-motion: reduce) {
  .actions-toggle,
  .actions-toggle-icon {
    transition: none;
  }
}

:global(.design-card-actions-popover.el-popover) {
  max-width: calc(100vw - 24px);
  padding: 10px;
  border-color: var(--studio-border);
  border-radius: var(--studio-radius-lg);
  background: var(--studio-surface-soft);
  box-shadow: var(--studio-shadow-lg);
}
.list-subtitle {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 10px;
  margin-top: 7px;
  color: var(--studio-text-subtle);
  font-size: 12px;
  line-height: 1.5;
}
.design-card.design-card--list {
  height: auto;
  display: grid;
  grid-template-columns: var(--design-list-columns);
  gap: 16px;
  align-items: center;
  padding: 12px 18px;
  border: 0;
  border-radius: 0;
  box-shadow: none;
  font-size: 12px;
}
.design-card--list:hover { transform: none; background: var(--studio-surface-raised); }
.design-card--list :deep(.el-card__header) { grid-column: 2; grid-row: 1; padding: 0; border: 0; min-width: 0; }
.design-card--list :deep(.el-card__body),
.design-card--list .design-info,
.design-card--list .design-details,
.design-card--list .meta,
.design-card--list .product-meta { display: contents; }
.design-card--list .meta { font-size: 12px; }
.design-card--list .card-header { padding: 0; }
.design-card--list .title { font-weight: 650; font-size: 14px; }
.design-card--list .status-dot { display: none; }
.design-card--list .design-background { grid-column: 1; grid-row: 1; width: 48px; height: 48px; padding: 0; border-radius: 10px; }
.design-card--list .background-image { object-fit: contain; }
.design-card--list .details-heading { grid-column: 3; grid-row: 1; font-weight: 600; }
.design-card--list .app-id { grid-column: 4; grid-row: 1; }
.design-card--list .store-weight-editor { grid-column: 5; grid-row: 1; margin: 0; }
.design-card--list .store-weight-editor > span,
.design-card--list .meta-label { display: none; }
.design-card--list .app-ops-entry:not(:first-child) { margin-left: 0; }
.design-card--list .app-ops-entry { grid-column: 6; grid-row: 1; margin: 0; }
.design-card--list .business-metrics-row { grid-column: 7; grid-row: 1; flex-direction: column; align-items: flex-start; gap: 4px; }
.design-card--list .updated-cell { grid-column: 8; grid-row: 1; }
.design-card--list .packaged-cell { grid-column: 9; grid-row: 1; }
.design-card--list .published-cell { grid-column: 10; grid-row: 1; }
.design-card--list .package-info { grid-column: 11; grid-row: 1; }
.design-card--list .actions-bar { grid-column: 12; grid-row: 1; align-self: center; }
.design-card--list .last-go-live-row { white-space: nowrap; font-variant-numeric: tabular-nums; }
.design-card--list .list-subtitle { flex-wrap: nowrap; margin-top: 4px; }
.list-design-uid { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.design-card--management :deep(.el-button) { min-height: 36px; font-size: 13px; background: var(--studio-surface-raised); color: var(--studio-text); border-color: var(--studio-border); }
.design-card--management .build-task-row :deep(.build-task-download),
.design-card--management .build-task-row :deep(.build-task-preview),
.design-card--management .build-task-row :deep(.build-task-publish) {
  flex: 0 0 auto;
  width: auto;
  min-height: 26px;
  height: 26px;
  margin-left: 8px;
  padding: 0 8px;
  font-size: 12px;
}
.design-card--management :deep(.el-button:hover:not(:disabled)) { background: var(--studio-primary-soft); border-color: var(--studio-primary); }
.design-card--management :deep(.el-button:disabled) { opacity: .5; }
.design-card--management :deep(.el-button--danger) { color: var(--studio-danger, #c93838); }
.design-card.design-card--summary.design-card--list { grid-template-columns: 48px minmax(160px, 1fr) auto; }
.design-card--summary.design-card--list :deep(.el-card__header) { grid-column: 2; grid-row: 1; }
.design-card--summary.design-card--list :deep(.el-card__body),
.design-card--summary.design-card--list .design-info { display: contents; }
.design-card--summary.design-card--list .summary-meta { grid-column: 3; grid-row: 1; padding: 0; gap: 2px; }
.summary-downloads-row { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; min-height: 24px; }
.summary-downloads-row .app-id { white-space: nowrap; font-variant-numeric: tabular-nums; }
.design-card--summary:not(.design-card--list) :deep(.el-card__body) { padding-bottom: 6px; }
.summary-delete-action { display: inline-flex; align-items: center; justify-content: center; width: 24px; height: 24px; margin-left: auto; padding: 0; border: 0; border-radius: 4px; background: transparent; color: var(--studio-text-muted); font-size: 14px; cursor: pointer; }
.summary-delete-action:hover { color: var(--el-color-danger); background: var(--el-color-danger-light-9); }
.summary-delete-action:disabled { opacity: 0.45; cursor: not-allowed; }
.summary-downloads { white-space: nowrap; font-variant-numeric: tabular-nums; }
.design-card--summary .summary-meta .package-info { display: flex; flex-direction: column; gap: 2px; margin: 0; }
.design-card--summary .summary-meta .package-icon-btn { text-decoration: none; flex-shrink: 0; }
.design-card--summary.design-card--list .list-design-uid { display: none; }
.design-card--summary.design-card--list .status-dot { display: inline-block; }
.design-card--summary.design-card--list .title-row { justify-content: flex-start; gap: 12px; }
.design-card--summary.design-card--list .title { flex: 0 1 auto; }
.design-card--management { border: 0; border-radius: 0; background: transparent; box-shadow: none; }
.design-card--management:hover { transform: none; box-shadow: none; }
.design-card--management :deep(.el-card__body) { padding: 0; }
.design-card--management .actions-bar { gap: 8px; }
.design-card--management .action-group { padding: 10px; }
.management-information { padding: 22px; border-radius: 12px; }
.record-heading { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 20px; }
.management-information .record-heading h2 { margin: 0; font-size: 16px; font-weight: 600; }
.review-state { font-size: 11px; padding: 3px 9px; border-radius: 20px; background: var(--studio-surface-soft); border: 1px solid var(--studio-border); }
.record-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px 24px; margin: 0; }
.record-grid dt { color: var(--studio-text-subtle); font-size: 11px; }
.record-grid dd { margin: 5px 0 0; color: var(--studio-text); font-size: 13px; font-weight: 500; font-variant-numeric: tabular-nums; }
.record-grid .package-info { border: 0; padding: 0; margin: 5px 0 0; display: flex; flex-wrap: wrap; gap: 6px; }
.package-state { font-size: 11px; color: var(--studio-primary); background: var(--studio-primary-soft); border-radius: 4px; padding: 3px 7px; }.package-state.package-failed { color: var(--studio-danger, #c93838); }
.new-release-label { display: block; margin-top: 5px; color: var(--studio-primary); font-size: 11px; }
.record-business { display: flex; flex-wrap: wrap; align-items: center; gap: 24px; padding-top: 16px; margin-top: 20px; border-top: 1px solid var(--studio-border); font-size: 11px; color: var(--studio-text-muted); }.record-business strong { margin-left: 8px; color: var(--studio-text); font-size: 13px; }.record-business .store-weight-editor { margin: 0 0 0 auto; }
.record-identifiers { margin-top: 16px; color: var(--studio-text-subtle); font-size: 11px; }.record-identifiers summary { cursor: pointer; }.record-identifiers code, .record-identifiers > span { display: block; margin-top: 8px; overflow-wrap: anywhere; }
@media(max-width: 720px) { .record-grid { gap: 16px; }.record-business { gap: 16px; }.record-business .store-weight-editor { margin-left: 0; } }
</style>
