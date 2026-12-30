<template>
  <InlinePublishPanel :model-value="formReady">
    <template #header>
      <div class="publish-header">
        <div><span class="publish-title">{{ activeSection ? publishSectionCopy[activeSection].title : t('goLive.title') }}</span><p v-if="activeSection" class="section-intro">{{ publishSectionCopy[activeSection].description }}</p></div>
      </div>
    </template>
    <p v-show="!activeSection || activeSection === 'listing'" v-if="aiPrices && (aiCapabilities.TAGS || aiCapabilities.DESCRIPTION || aiCapabilities.BANNER)" class="ai-credit-hint">{{ t('credits.aiCost', { tags: aiPrices.TAGS, description: aiPrices.DESCRIPTION, banner: aiPrices.BANNER }) }}</p>
    <details v-if="designWarnings.length" open style="color:var(--el-color-warning); margin:10px 0">
      <summary>Design checks · {{ designWarnings.length }}</summary>
      <div v-for="(warning, index) in designWarnings" :key="index">{{ warning }}</div>
    </details>
    <el-form ref="formRef" :model="form" :rules="rules" label-width="120px" class="go-live-form">
      <section v-show="!activeSection || activeSection === 'listing'" class="publish-content-group" data-publish-section="listing">
      <DescriptionLanguageTabs v-model="descriptionLanguage" :languages="descriptionLanguages" :fixed-languages="['en', 'zh']" :disabled="loading || generatingDescription" @add="addDescriptionLanguage" @remove="removeDescriptionLanguage" />
      <el-form-item :label="t('submitDesign.designName')" prop="name">
        <el-input class="product-name-input" :model-value="readName(descriptionLanguage)" @update:model-value="writeName(descriptionLanguage, $event)" :disabled="loading" maxlength="255" :aria-label="descriptionLanguageLabel(descriptionLanguage)" dir="auto">
          <template #append>
            <el-button @click="copyDesignName" :icon="CopyDocument">{{ t('common.copy') }}</el-button>
          </template>
        </el-input>
      </el-form-item>
      <el-form-item v-if="currentDesign?.copiedFromDesignUid" :label="t('goLive.sourceDesign')">
        <div class="source-design-links">
          <span v-if="sourceAppId">{{ t('card.appId') }}: {{ sourceAppId }}</span>
          <el-link
            :href="`https://studio.wristo.io/design?id=${encodeURIComponent(currentDesign.copiedFromDesignUid)}`"
            target="_blank"
            rel="noopener noreferrer"
            type="primary"
          >{{ t('goLive.openSourceDesign') }}</el-link>
          <el-link
            :disabled="loadingSourceLink"
            @click="openSourceStore('wristo')"
            target="_blank"
            rel="noopener noreferrer"
            type="primary"
          >Wristo Store</el-link>
          <el-link
            :disabled="loadingSourceLink"
            @click="openSourceStore('garmin')"
            target="_blank"
            rel="noopener noreferrer"
            type="primary"
          >{{ t('goLive.openSourceGarminStore') }}</el-link>
        </div>
      </el-form-item>

      <el-form-item :label="t('goLive.shortDescription')" prop="shortDescription">
        <el-input v-model="form.shortDescription" type="textarea" :rows="3" maxlength="255" show-word-limit :disabled="loading" />
        <div class="form-tip">{{ t('goLive.shortDescriptionTip') }}</div>
      </el-form-item>

      <el-form-item :label="t('submitDesign.description')" prop="description" required>
        <el-input class="product-description-input" :model-value="activeDescription" @update:model-value="writeDescription(descriptionLanguage, $event)" :disabled="loading" type="textarea" :rows="10" maxlength="20000" :aria-label="descriptionLanguageLabel(descriptionLanguage)" dir="auto" />
        <div class="description-actions">
          <CopyGarminDescriptionButton :text="activeDescription" />
          <el-button v-if="canGenerateDescription" size="small" type="primary" :loading="generatingDescription" @click="refreshDescription">{{ t('goLive.generateDescription') }}</el-button>
        </div>
        <DescriptionExplanation v-if="descriptionLanguage === 'en'" :key="currentDesign?.designUid" :product-id="currentDesign?.product?.id" :text="activeDescription" :enabled="!!aiCapabilities.DESCRIPTION && !loading" />
        <div v-if="descriptionConfigLoaded && !hasDescriptionTemplate" class="form-tip" role="status">{{ t('descriptionLanguages.missingTemplate') }}</div>
        <div class="form-tip">
          {{ t('goLive.descriptionConsistencyTip') }}
        </div>
        <div class="form-tip">
          {{ t('goLive.descriptionTemplateTip') }}
          <el-link type="primary" @click="openSettings" style="font-size: 12px;">{{ t('nav.settings') }}</el-link>
        </div>
      </el-form-item>
      <CategorySelector v-model:category-ids="form.categoryIds" :categories="categories" :loading-categories="loadingCategories" />
      <ProductTagSelector
        :tag-ids="form.tagIds"
        :show-generation="aiCapabilities.TAGS"
        :can-generate="canGenerateTags && aiCapabilities.TAGS"
        :generating="generatingTags"
        :generation-status="tagGenerationStatus"
        @generate="generateTags"
        :limit="MAX_PRODUCT_TAGS"
        @update:tag-ids="updateProductTags"
        :tags="productTags"
        :loading="loadingProductTags || loadingTagGeneration"
        :disabled="productTagsLoadFailed"
      />
      </section>
      <section v-show="!activeSection || activeSection === 'media'" class="publish-content-group media-library" data-publish-section="media">
      <el-form-item class="media-primary-card" :label="t('goLive.heroImage')">
        <div class="image-pair">
          <div class="image-upload-container">
            <div class="upload-title-row">
              <div class="upload-title">{{ t('goLive.cropImage') }}</div>
              <el-tooltip :content="t('goLive.cropImageTip')" placement="top">
                <el-icon class="tip-icon-inline"><QuestionFilled /></el-icon>
              </el-tooltip>
            </div>
            <div class="primary-image-editor" :data-primary-image="'hero'">
              <el-upload v-if="userStore.isAdminUser" action="#" :auto-upload="false" :show-file-list="false"
                accept="image/png,image/jpeg,image/webp,image/gif" :disabled="loading || uploadingPrimaryImage"
                :on-change="(file: UploadFile) => handlePrimaryImageChange('hero', file)">
                <el-image v-if="form.garminImageUrl" class="primary-image-preview" :src="form.garminImageUrl" :alt="t('goLive.cropImage')" fit="cover" />
                <div v-else class="primary-image-preview primary-image-empty"><el-icon><Plus /></el-icon><span>{{ t('common.upload') }}</span></div>
              </el-upload>
              <el-image v-else class="primary-image-preview" :src="form.garminImageUrl" :alt="t('goLive.cropImage')" fit="cover" />
              <el-button v-if="userStore.isAdminUser && (form.garminImageUrl)" class="primary-image-remove" circle size="small" type="danger"
                :disabled="loading || uploadingPrimaryImage" :title="t('goLive.removeImage')" :aria-label="t('goLive.removeImage')"
                @click.stop="removePrimaryImage('hero')">×</el-button>
            </div>
          </div>

          <div class="image-upload-container">
            <div class="upload-title-row">
              <div class="upload-title">{{ t('goLive.rawImage') }}</div>
              <el-tooltip :content="t('goLive.rawImageTip')" placement="top">
                <el-icon class="tip-icon-inline"><QuestionFilled /></el-icon>
              </el-tooltip>
            </div>
            <div class="primary-image-editor" :data-primary-image="'raw'">
              <el-upload v-if="userStore.isAdminUser" action="#" :auto-upload="false" :show-file-list="false"
                accept="image/png,image/jpeg,image/webp,image/gif" :disabled="loading || uploadingPrimaryImage"
                :on-change="(file: UploadFile) => handlePrimaryImageChange('raw', file)">
                <el-image v-if="form.previewImageUrl || form.rawImageUrl" class="primary-image-preview" :src="form.previewImageUrl || form.rawImageUrl" :alt="t('goLive.rawImage')" fit="cover" />
                <div v-else class="primary-image-preview primary-image-empty"><el-icon><Plus /></el-icon><span>{{ t('common.upload') }}</span></div>
              </el-upload>
              <el-image v-else class="primary-image-preview" :src="form.previewImageUrl || form.rawImageUrl" :alt="t('goLive.rawImage')" fit="cover" />
              <el-button v-if="userStore.isAdminUser && (form.previewImageUrl || form.rawImageUrl)" class="primary-image-remove" circle size="small" type="danger"
                :disabled="loading || uploadingPrimaryImage" :title="t('goLive.removeImage')" :aria-label="t('goLive.removeImage')"
                @click.stop="removePrimaryImage('raw')">×</el-button>
            </div>
          </div>
        </div>
      </el-form-item>
      <el-form-item class="media-primary-card media-banner-card" :label="t('goLive.homepageBanner')">
        <template #label>
          <div class="media-section-heading">
            <span>{{ t('goLive.homepageBanner') }}</span>
            <div class="banner-heading-actions">
              <el-tooltip :content="t('goLive.bannerTip')" placement="top">
                <el-icon class="tip-icon-inline"><QuestionFilled /></el-icon>
              </el-tooltip>
              <el-button
                v-if="aiCapabilities.BANNER"
                class="banner-refresh"
                circle
                size="small"
                :icon="Refresh"
                :loading="generatingBanner || loadingBannerPrice"
                :disabled="loading || !aiCapabilities.BANNER"
                :title="t('goLive.generateBanner')"
                :aria-label="t('goLive.generateBanner')"
                @click.stop="refreshBanner"
              />
            </div>
          </div>
        </template>
        <div class="image-upload-container banner-container" :aria-busy="generatingBanner">
          <el-upload 
            class="image-uploader" 
            action="#" 
            :auto-upload="false" 
            :show-file-list="false" 
            accept=".jpg,.jpeg,.png,.gif"
            :before-upload="beforeBannerUpload"
            :on-change="handleBannerChange"
            :disabled="generatingBanner"
          >
            <div class="upload-area banner-area image-remove-host">
              <img v-if="form.bannerImageUrl" :src="form.bannerImageUrl" class="uploaded-image" />
              <div v-else class="upload-placeholder">
                <el-icon class="upload-icon"><Plus /></el-icon>
                <span>{{ t('goLive.clickUploadBanner') }}</span>
              </div>
              <el-button
                v-if="form.bannerImageUrl"
                class="image-remove-button banner-remove"
                type="danger"
                circle
                size="small"
                :disabled="generatingBanner"
                :title="t('goLive.removeImage')"
                :aria-label="t('goLive.removeImage')"
                @click.stop="removeBannerImage"
              >×</el-button>
            </div>
          </el-upload>
          <div v-if="generatingBanner" class="form-tip" role="status">{{ t('goLive.generatingBanner') }}</div>
        </div>
      </el-form-item>

      <!-- Product images -->
      <el-form-item class="media-gallery">
        <template #label><div class="media-section-heading"><span>{{ t('goLive.productImages') }}</span>          <div class="product-image-download-row">
            <el-dropdown
              trigger="click"
              :disabled="form.productImages.length === 0 || downloadingImages"
              @command="downloadAllProductImages"
            >
              <el-button class="download-images-action" text size="small" :icon="Download" :loading="downloadingImages">
                {{ t('goLive.downloadAllImages') }}
              </el-button>
              <template #dropdown>
                <el-dropdown-menu>
                  <el-dropdown-item command="thumbnail">
                    {{ t('goLive.downloadThumbnail') }}
                  </el-dropdown-item>
                  <el-dropdown-item command="original">
                    {{ t('goLive.downloadOriginal') }}
                  </el-dropdown-item>
                  <el-dropdown-item command="all">
                    {{ t('goLive.downloadAllSizes') }}
                  </el-dropdown-item>
                </el-dropdown-menu>
              </template>
            </el-dropdown>
          </div>
</div></template>
        <div class="product-image-section">
          <ProductImagesEditor
            v-model="productImageItems"
            image-type="product"
            :total-count="form.productImages.length"
            :max-total="PRODUCT_IMAGE_LIMIT"
          />
          <div class="form-tip">{{ t('goLive.productImagesUsed', { count: productImageItems.length, max: PRODUCT_IMAGE_LIMIT }) }}</div>
        </div>
      </el-form-item>

      <!-- Social images -->
      <el-form-item class="media-gallery" :label="t('goLive.socialImages')">
        <div class="product-image-section">
          <ProductImagesEditor
            v-model="socialImageItems"
            image-type="social"
            :total-count="form.productImages.length"
            :max-total="PRODUCT_IMAGE_LIMIT"
          />
          <div class="form-tip">{{ t('goLive.productImagesUsed', { count: socialImageItems.length, max: PRODUCT_IMAGE_LIMIT }) }}</div>
        </div>
      </el-form-item>

      <el-form-item v-if="currentDesign?.designUid && (!activeSection || activeSection === 'media')" :label="t('goLive.promo')">
        <PromoVideo :key="currentDesign.designUid" :uid="currentDesign.designUid" />
      </el-form-item>

      <el-form-item :label="t('goLive.youtubeUrl')">
        <el-input
          v-model="form.youtubeUrl"
          :placeholder="t('goLive.enterYoutubeUrl')"
          clearable
        />
        <div class="form-tip">
          {{ t('goLive.youtubeUrlTip') }}
        </div>
      </el-form-item>
      </section>
      <section v-show="!activeSection || activeSection === 'distribution'" class="publish-content-group" data-publish-section="distribution">
      <el-form-item v-if="userStore.isAdminUser && currentDesign?.product?.appId" :label="t('goLive.displayWeight')">
        <el-input-number v-model="displayWeightDraft" data-testid="display-weight" :aria-label="t('goLive.displayWeight')"
          :min="0" :max="99" :step="1" :precision="0" :disabled="displayWeightSaving || loading" />
        <el-button data-testid="save-display-weight" :loading="displayWeightSaving"
          :disabled="displayWeightSaving || loading || !validDisplayWeight || displayWeightDraft === savedDisplayWeight"
          @click="saveDisplayWeight">{{ t('common.save') }}</el-button>
        <div class="form-tip">{{ t('goLive.displayWeightHint') }}</div>
      </el-form-item>
      <el-form-item v-if="userStore.isAdminUser && currentDesign?.product?.appId" :label="t('goLive.wechatAccess')">
        <el-switch data-testid="wechat-access" :aria-label="t('goLive.wechatAccess')"
          :model-value="currentDesign.product.wechatAccess === true" :loading="wechatAccessSaving"
          :disabled="loading || wechatAccessSaving" @update:model-value="saveWechatAccess" />
        <div class="form-tip">{{ t('goLive.wechatAccessHint') }}</div>
      </el-form-item>
      <!-- Garmin Store URL -->
      <el-form-item :label="t('goLive.garminStoreUrl')" prop="garminStoreUrl">
        <el-input 
          v-model="form.garminStoreUrl" 
          :placeholder="t('goLive.enterGarminStoreUrl')"
          clearable
        />
        <div class="form-tip">
          {{ t('goLive.storeUrlPublishTip') }}
        </div>
      </el-form-item>


      <BundleSelector
        v-model:bundleIds="form.bundleIds"
        :bundles="availableBundles"
        :loadingBundles="loadingBundles"
      />
      <PaymentSettings v-if="currentDesign?.designUid" :key="currentDesign.designUid" ref="paymentSettings" unified-save
        :design-uid="currentDesign.designUid" :design-version="currentDesign.version" :last-go-live="currentDesign.product?.lastGoLive"
        @loaded="applyPaymentConfig" @saved="applyPaymentVersion" />
      <el-form-item :label="t('payment.pointsRedemption')">
        <el-switch v-model="form.pointsEnabled" data-testid="points-enabled" :disabled="loading || pointsLoading || pointsLoadFailed" />
        <div v-if="pointsLoadFailed" class="form-tip" role="alert">
          {{ t('payment.pointsLoadFailed') }}
          <el-button link @click="loadPointsRedemption(form.appId)">{{ t('payment.pointsRetry') }}</el-button>
        </div>
      </el-form-item>
      <el-form-item v-if="form.pointsEnabled" :label="t('payment.pointsRequired')" required>
        <el-input-number v-model="form.redemptionPoints" data-testid="redemption-points"
          :disabled="loading || pointsLoading || pointsLoadFailed" :min="1" :max="100000" :precision="0" :step="1" />
        <div class="form-tip">{{ t('payment.pointsTip') }}</div>
      </el-form-item>
      <CompanionAppLinks :visible="formReady" />      <details class="application-identity">
        <summary>Application identity &amp; lifecycle <span>App ID, UUID and availability</span></summary>
      <el-form-item :label="t('card.appId')">
        <el-input v-model="form.appId" disabled>
          <template #append>
            <el-button @click="copyAppId" :icon="CopyDocument">{{ t('common.copy') }}</el-button>
          </template>
        </el-input>
      </el-form-item>
      <el-form-item :label="t('goLive.appUuid')">
        <el-input class="app-uuid-input" v-model="form.garminAppUuid" :readonly="!userStore.isAdminUser" :disabled="loading || lifecycleBusy" maxlength="36">
          <template #append>
            <el-button @click="copyAppUuid" :icon="CopyDocument" :disabled="!form.garminAppUuid">{{ t('common.copy') }}</el-button>
          </template>
        </el-input>
      </el-form-item>
      <el-form-item v-if="userStore.isAdminUser" :label="t('goLive.lifecycle')">
        <el-button v-if="currentDesign?.product.status !== 0" data-testid="unpublish-app" type="danger" plain :disabled="loading || lifecycleBusy" @click="changeLifecycle('unpublish')">{{ t('goLive.unpublish') }}</el-button>
        <template v-else>
          <el-tag type="info">{{ t('goLive.unpublished') }}</el-tag>
          <el-button data-testid="regenerate-uuid" :disabled="loading || lifecycleBusy" @click="changeLifecycle('regenerate')">{{ t('goLive.regenerateUuid') }}</el-button>
          <div class="form-tip">{{ t('goLive.repackageHint') }}</div>
        </template>
      </el-form-item>
      </details>
      </section>

    </el-form>
    <template #footer>
      <span class="publish-footer">
        <el-button data-testid="save-details" @click="handleConfirm(false)" :loading="loading" :disabled="generatingBanner">{{ t('common.save') }}</el-button>
        <el-button data-testid="publish-details" type="primary" @click="handleConfirm(true)" :loading="loading" :disabled="generatingBanner">{{ t('goLive.publishAction') }}</el-button>
      </span>
    </template>
  </InlinePublishPanel>
  <el-dialog v-model="bannerConfirmVisible" :title="t('goLive.generateBanner')" width="min(520px, 94vw)" append-to-body :close-on-click-modal="false">
    <p v-if="bannerCreditCost !== null">{{ t('goLive.bannerCreditCost', { cost: bannerCreditCost }) }}</p>
    <p class="form-tip">{{ t('goLive.bannerChargeNotice') }}</p>
    <el-form label-position="top">
      <el-form-item :label="t('goLive.bannerCustomPrompt')">
        <el-input v-model="bannerCustomPrompt" type="textarea" :rows="5" maxlength="2000" show-word-limit :placeholder="t('goLive.bannerPromptPlaceholder')" />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="bannerConfirmVisible = false">{{ t('common.cancel') }}</el-button>
      <el-button type="primary" :disabled="bannerCreditCost === null || generatingBanner" @click="confirmBannerGeneration">{{ t('goLive.bannerConfirmGenerate', { cost: bannerCreditCost ?? 0 }) }}</el-button>
    </template>
  </el-dialog>
  <DesignerDefaultConfigDialog ref="designerConfigDialog" @saved="loadDescriptionConfig" />
</template>

<script setup lang="ts">
import PromoVideo from './PromoVideo.vue'
import DescriptionLanguageTabs from '@/components/common/DescriptionLanguageTabs.vue'
import PaymentSettings from './PaymentSettings.vue'
import type { PaymentConfig } from '@/api/wristo/paymentConfig'
const paymentSettings = ref<InstanceType<typeof PaymentSettings>>()
function applyPaymentVersion(config: PaymentConfig) {
  if (currentDesign.value && config.designVersion != null) currentDesign.value.version = config.designVersion
}
function applyPaymentConfig(config: PaymentConfig) {
  form.paymentMethod = config.paymentMethod; form.price = config.price; form.trialLasts = config.trialLasts
}

import { publishSectionCopy, publishSectionForInvalidFields, type PublishSection } from './publishSections'
import InlinePublishPanel from './InlinePublishPanel.vue'
import { useStudioMembershipGate } from '@/composables/useStudioMembershipGate'
import CompanionAppLinks from '@/components/common/CompanionAppLinks.vue'
import { showErrorOnce } from '@/utils/errorMessage'

import CopyGarminDescriptionButton from '@/components/common/CopyGarminDescriptionButton.vue'
import { computed, h, ref, reactive, onMounted, onBeforeUnmount, watch } from 'vue'
import type { Bundle } from '@/types/api/bundle'
import type { ProductTag, ProductTagGeneration } from '@/types/api/productTag'
import { getProductTagsPage, getProductTagGeneration, generateProductTags } from '@/api/wristo/productTags'
import { productsApi } from '@/api/wristo/products'
import { designApi } from '@/api/wristo/design'
import { useMessageStore } from '@/stores/message'
import { Design } from '@/types/api/design'
import { getAiCapabilities, getAiPrices, type AiCapabilities, type AiPrices } from '@/api/wristo/studioAi'
import { Plus, CopyDocument, Download, QuestionFilled, Refresh } from '@element-plus/icons-vue'
import { uploadImage } from '@/api/image'
import { uploadBase64Image } from '@/utils/image'
import { ElMessage, ElMessageBox, ElLoading } from 'element-plus'
import type { UploadFile } from 'element-plus'
import { useUserStore } from '@/stores/user'
import type { ApiResponse } from '@/types/api/api'
import type { FormInstance, FormRules } from 'element-plus'
import { designerDefaultConfigApi } from '@/api/wristo/designerDefaultConfig'
import type { DesignerDefaultConfigVO } from '@/types/api/designer-default-config'
import DesignerDefaultConfigDialog from '@/components/dialogs/DesignerDefaultConfigDialog.vue'
import DescriptionExplanation from '@/components/common/DescriptionExplanation.vue'
import CategorySelector from '@/components/common/CategorySelector.vue'
import { getBasicCategories } from '@/api/wristo/categories'
import type { Category } from '@/types/api/category'
import ProductTagSelector from '@/components/common/ProductTagSelector.vue'
import BundleSelector from '@/components/common/BundleSelector.vue'
import ProductImagesEditor from '@/components/common/ProductImagesEditor.vue'
import { inspectDesign } from '@/engine/services/inspectDesign'
import { useI18n } from '@/i18n'
import {
  buildGenerateDescriptionPayload,
  descriptionTemplateUsesAi,
  getDescriptionTemplate,
  descriptionLanguageLabel,
  type DescriptionTemplateLanguage,
} from '@/utils/descriptionTemplateLanguage'
import { normalizeTrialLasts } from '@/utils/paymentMethod'
import type { ProductImageItem } from '@/types/product'
import {
  buildProductImageArchive,
  saveProductImageArchive,
  type ProductImageDownloadMode,
} from '@/components/common/productImageDownload'
import { MAX_PRODUCT_TAGS, tagDescriptionSuffix, syncTagDescription, filterEnabledProductTags, restorePublishedTagIds, validatePublishedTagIds } from './goLiveTags'
import {
  PRODUCT_IMAGE_LIMIT,
  groupProductImages,
  normalizeProductImage,
  replaceProductImageGroup,
  toProductImageSelections,
} from '@/components/common/productImageModel'

const aiCapabilities = ref<AiCapabilities>({ TAGS: false, DESCRIPTION: false, BANNER: false })
const aiPrices = ref<AiPrices | null>(null)
const loadingAiCapabilities = ref(false)
const descriptionConfig = ref<DesignerDefaultConfigVO | null>(null)
const descriptionConfigLoaded = ref(false)
let aiCapabilitiesVersion = 0
const loadAiCapabilities = async () => {
  const version = ++aiCapabilitiesVersion
  aiCapabilities.value = { TAGS: false, DESCRIPTION: false, BANNER: false }
  aiPrices.value = null
  loadingAiCapabilities.value = true
  try {
    const [response, prices] = await Promise.all([getAiCapabilities(), getAiPrices()])
    if (version !== aiCapabilitiesVersion) return
    if (response.code !== 0 || !response.data) throw new Error('AI capabilities unavailable')
    if (prices.code !== 0 || !prices.data) throw new Error('AI prices unavailable')
    aiPrices.value = prices.data
    aiCapabilities.value = { TAGS: response.data.TAGS === true, DESCRIPTION: response.data.DESCRIPTION === true, BANNER: response.data.BANNER === true }

  } catch (error) {
    if (version === aiCapabilitiesVersion) showErrorOnce(error, t('goLive.aiStatusFailed'))
  } finally {
    if (version === aiCapabilitiesVersion) loadingAiCapabilities.value = false
  }
}

let descriptionConfigVersion = 0
const loadDescriptionConfig = async () => {
  const version = ++descriptionConfigVersion
  descriptionConfigLoaded.value = false
  descriptionConfig.value = null
  const uid = userStore.userInfo?.id
  if (!uid) return
  try {
    const response = await designerDefaultConfigApi.getByUserId(uid)
    if (version !== descriptionConfigVersion) return
    if (response.code !== 0) throw new Error('Description templates unavailable')
    descriptionConfig.value = response.data ?? null
    descriptionConfigLoaded.value = true
  } catch (error) {
    if (version === descriptionConfigVersion) showErrorOnce(error, t('descriptionLanguages.loadFailed'))
  }
}

defineProps<{ activeSection?: PublishSection }>()
const membershipGate = useStudioMembershipGate()
const formReady = ref(false)
const loading = ref(false)
const downloadingImages = ref(false)
const currentDesign = ref<Design | null>(null)
const designWarnings = computed(() => inspectDesign(currentDesign.value?.configJson))
const wechatAccessSaving = ref(false)
async function saveWechatAccess(value: boolean | string | number) {
  const design = currentDesign.value
  if (!userStore.isAdminUser || !design?.product.appId || loading.value || wechatAccessSaving.value || typeof value !== 'boolean') return
  wechatAccessSaving.value = true
  try {
    const response = await productsApi.updateWechatAccess(design.product.appId, value)
    if (currentDesign.value !== design) return
    if (response.code !== 0 || response.data?.wechatAccess !== value) throw new Error(response.msg || t('common.saveFailed'))
    design.product.wechatAccess = value
    messageStore.success(t('common.savedSuccessfully'))
  } catch (error) {
    if (currentDesign.value === design) showErrorOnce(error, t('common.saveFailed'))
  } finally {
    wechatAccessSaving.value = false
  }
}

const displayWeightDraft = ref<number | undefined>(20)
const displayWeightSaving = ref(false)
const savedDisplayWeight = computed(() => currentDesign.value?.product.storeWeight ?? 20)
const validDisplayWeight = computed(() => Number.isInteger(displayWeightDraft.value) && displayWeightDraft.value! >= 0 && displayWeightDraft.value! <= 99)
watch(savedDisplayWeight, value => { displayWeightDraft.value = value })
async function saveDisplayWeight() {
  const design = currentDesign.value
  const weight = displayWeightDraft.value
  if (!userStore.isAdminUser || !design?.product.appId || displayWeightSaving.value || loading.value || !validDisplayWeight.value || weight === savedDisplayWeight.value) return
  displayWeightSaving.value = true
  try {
    const response = await productsApi.updateStoreWeight(design.product.appId, weight!)
    if (currentDesign.value !== design) return
    if (response.code !== 0 || !response.data) throw new Error(response.msg || t('common.saveFailed'))
    design.product.storeWeight = response.data.storeWeight ?? weight!
    displayWeightDraft.value = design.product.storeWeight
    messageStore.success(t('common.savedSuccessfully'))
  } catch (error) {
    if (currentDesign.value === design) showErrorOnce(error, t('common.saveFailed'))
  } finally {
    displayWeightSaving.value = false
  }
}
const sourceAppId = ref<number | null>(null)
const loadingSourceLink = ref(false)

const openSourceStore = async (store: 'wristo' | 'garmin') => {
  const sourceUid = currentDesign.value?.copiedFromDesignUid
  if (!sourceUid || loadingSourceLink.value) return
  // Open during the click event so the browser does not block the async navigation.
  const target = window.open('about:blank', '_blank')
  if (!target) {
    messageStore.warning(t('goLive.sourcePopupBlocked'))
    return
  }
  target.opener = null
  loadingSourceLink.value = true
  try {
    const response = await designApi.getDesignByUid(sourceUid, { populate: 'product' })
    if (response.code !== 0 || !response.data) throw new Error('Source design unavailable')
    const product = response.data.product
    if (currentDesign.value?.copiedFromDesignUid === sourceUid) {
      sourceAppId.value = product?.appId ?? null
    }
    const url = store === 'wristo'
      ? (product?.appId ? `https://wristo.io/app/${product.appId}` : '')
      : product?.garminStoreUrl?.trim()
    if (!url || !/^https?:\/\//i.test(url)) {
      target.close()
      messageStore.warning(t('goLive.sourceLinkUnavailable'))
      return
    }
    target.location.href = url
  } catch (caughtError) {
    target.close()
    showErrorOnce(caughtError, t('goLive.sourceLoadFailed'))
  } finally {
    loadingSourceLink.value = false
  }
}

const formRef = ref<FormInstance | null>(null)
type DesignerConfigDialogRef = { show: (productId?: number, paymentMethod?: string, language?: string) => void | Promise<void> }
const designerConfigDialog = ref<DesignerConfigDialogRef | null>(null)
const { t } = useI18n()

const rules: FormRules = {
  name: [
    { required: true, whitespace: true, message: t('createDesign.enterNameRequired'), trigger: ['blur', 'change'] },
  ],
  description: [
    { required: true, whitespace: true, message: t('submitDesign.enterDescription'), trigger: ['blur', 'change'] },
  ],
  tagIds: [
    {
      validator: (_rule, value, callback) => {
        const result = validatePublishedTagIds(value)
        if (result === 'required') {
          callback(new Error(t('productTags.required')))
          return
        }
        if (result === 'invalid') {
          callback(new Error(t('productTags.limit', { limit: MAX_PRODUCT_TAGS })))
          return
        }
        callback()
      },
      trigger: 'change',
    },
  ],
}

const openSettings = (): void => {
  if (designerConfigDialog.value && typeof designerConfigDialog.value.show === 'function') {
    designerConfigDialog.value.show(currentDesign.value?.product?.id, form.paymentMethod)
  }
}

const categories = ref<Category[]>([])
const loadingCategories = ref(false)
const categoriesLoadFailed = ref(false)
const productTags = ref<ProductTag[]>([])
const loadingProductTags = ref(false)
const productTagsLoadFailed = ref(false)
const loadingTagGeneration = ref(false)
const generatingTags = ref(false)
const canGenerateTags = ref(false)
const tagGenerationStatus = ref<ProductTagGeneration['status']>('ready')
let tagGenerationVersion = 0

const bundles = ref<Bundle[]>([])
const loadingBundles = ref(false)

const form = reactive({
  appId: 0,
  garminAppUuid: '',
  name: '',
  names: {} as Record<string, string>,
  shortDescription: '',
  description: '',
  descriptions: {} as Record<string, string>,
  // Hero / raw image URLs used by goLive payload
  garminImageUrl: '',
  rawImageUrl: '',
  previewImageUrl: '',
  bannerImageUrl: '',
  garminStoreUrl: '',
  youtubeUrl: '',
  categoryIds: [] as number[],
  tagIds: [] as number[],
  bundleIds: [] as number[],
  pointsEnabled: false,
  redemptionPoints: undefined as number | undefined,
  paymentMethod: 'free',
  trialLasts: 0.25,
  price: 2.49,
  // productImages: keep id + imageUrl, used by ProductImagesEditor and goLive payload
  productImages: [] as ProductImageItem[]
})

const readName = (language: string): string => language === 'en' ? form.name : form.names[language] || ''
const writeName = (language: string, value: string) => {
  if (language === 'en') form.name = value
  else form.names[language] = value
}
const descriptionLanguage = ref('en')
const addDescriptionLanguage = (language: string) => {
  if (!(language in form.descriptions)) form.descriptions[language] = ''
}
const removeDescriptionLanguage = (language: string) => {
  if (language === 'en' || language === 'zh') return
  descriptionRevisions[language] = (descriptionRevisions[language] || 0) + 1
  delete form.descriptions[language]
  delete form.names[language]
  if (descriptionLanguage.value === language) descriptionLanguage.value = 'en'
}
const descriptionRevisions: Record<string, number> = {}
const descriptionLanguages = computed(() => [...new Set(['en', 'zh', ...Object.keys(form.descriptions), ...Object.keys(form.names)])])
const readDescription = (language: string): string => language === 'en' ? form.description : form.descriptions[language] || ''
const writeDescription = (language: string, value: string) => {
  descriptionRevisions[language] = (descriptionRevisions[language] || 0) + 1
  if (language === 'en') form.description = value
  else form.descriptions[language] = value
}
const activeDescription = computed(() => readDescription(descriptionLanguage.value))
const hasDescriptionTemplate = computed(() => !!getDescriptionTemplate(descriptionConfig.value || {}, form.paymentMethod, descriptionLanguage.value).trim())
const selectedTemplateUsesAi = computed(() => descriptionTemplateUsesAi(descriptionConfig.value || {}, form.paymentMethod, descriptionLanguage.value as DescriptionTemplateLanguage))
const canGenerateDescription = computed(() => descriptionConfigLoaded.value && hasDescriptionTemplate.value && (!selectedTemplateUsesAi.value || aiCapabilities.value.DESCRIPTION))
const productImageItems = computed({
  get: () => groupProductImages(form.productImages).product,
  set: (items: ProductImageItem[]) => {
    form.productImages = replaceProductImageGroup(form.productImages, 'product', items)
  },
})

const socialImageItems = computed({
  get: () => groupProductImages(form.productImages).social,
  set: (items: ProductImageItem[]) => {
    form.productImages = replaceProductImageGroup(form.productImages, 'social', items)
  },
})

const downloadAllProductImages = async (mode: ProductImageDownloadMode) => {
  if (form.productImages.length === 0 || downloadingImages.value) return
  downloadingImages.value = true
  try {
    const result = await buildProductImageArchive(form.productImages, mode)
    if (!result.blob) {
      messageStore.error(t('goLive.imageDownloadFailed'))
      return
    }
    saveProductImageArchive(result.blob, form.appId)
    if (result.failed > 0) {
      messageStore.warning(t('goLive.imageDownloadPartial', { count: result.failed }))
    } else {
      messageStore.success(t('goLive.imageDownloadSuccess'))
    }
  } catch (error) {
    console.error('Failed to download product images:', error)
    showErrorOnce(error, t('goLive.imageDownloadFailed'))
  } finally {
    downloadingImages.value = false
  }
}

const messageStore = useMessageStore()
const userStore = useUserStore()
const emit = defineEmits(['success', 'section-change', 'package'])
const canPublishPaid = computed(() => userStore.isMerchantUser)
const availableBundles = computed(() => {
  const byId = new Map<number, Bundle>()
  for (const bundle of [...bundles.value, ...(currentDesign.value?.product?.bundles || [])]) {
    byId.set(Number(bundle.bundleId), { ...bundle, bundleId: Number(bundle.bundleId) })
  }
  return [...byId.values()]
})

let descriptionTagSuffix = ''
const updateProductTags = (ids: number[]) => {
  const next = tagDescriptionSuffix(ids, productTags.value)
  form.description = syncTagDescription(form.description, descriptionTagSuffix, next)
  descriptionTagSuffix = next
  form.tagIds = ids
}

const restoreCurrentProductTags = () => {
  const assigned = currentDesign.value?.product?.tags ?? []
  // Keep historical disabled selections available for round trips, without offering them as new choices.
  productTags.value = [...new Map([...productTags.value, ...assigned.filter(tag => !productTags.value.some(option => option.id === tag.id))].map(tag => [tag.id, tag])).values()]
  const selectedIds = assigned.map((tag) => tag.id)
  descriptionTagSuffix = tagDescriptionSuffix(selectedIds, productTags.value)
  const restored = restorePublishedTagIds(productTags.value, selectedIds)
  updateProductTags(restored)
}

const applyTagGeneration = (data: ProductTagGeneration, preserveDraft = false) => {
  tagGenerationStatus.value = data.status
  canGenerateTags.value = data.canGenerate
  if (!currentDesign.value || preserveDraft) return
  currentDesign.value.product.tags = data.tags
  // Status can return before the tag dictionary finishes loading.
  productTags.value = [...new Map([...productTags.value, ...data.tags].map(tag => [tag.id, tag])).values()]
  restoreCurrentProductTags()
}

const loadTagGeneration = async (appId: number, version: number, preserveDraft = false) => {
  try {
    const response = await getProductTagGeneration(appId)
    if (version !== tagGenerationVersion) return
    if (response.code !== 0 || !response.data) throw new Error(t('productTags.generationStatusFailed'))
    applyTagGeneration(response.data, preserveDraft)
  } catch (error) {
    if (version === tagGenerationVersion) showErrorOnce(error, t('productTags.generationStatusFailed'))
  } finally {
    if (version === tagGenerationVersion) loadingTagGeneration.value = false
  }
}

const confirmTextGenerationCost = async (scene: 'TAGS' | 'DESCRIPTION', isCurrent: () => boolean, count = 1) => {
  const response = await getAiPrices()
  if (!isCurrent()) return false
  if (response.code !== 0 || !response.data) throw new Error(t('goLive.aiStatusFailed'))
  const cost = response.data[scene] * count
  if (!Number.isInteger(cost) || cost < 1) throw new Error(t('goLive.aiStatusFailed'))
  aiPrices.value = response.data
  if (cost < 5) return true
  try {
    await ElMessageBox.confirm(t('goLive.bannerCreditCost', { cost }), t(scene === 'TAGS' ? 'goLive.confirmTagsGeneration' : 'goLive.generateDescription'), {
      confirmButtonText: t('goLive.bannerConfirmGenerate', { cost }),
      cancelButtonText: t('common.cancel'),
      type: 'warning',
      closeOnClickModal: false,
    })
    return isCurrent()
  } catch (error) {
    if (error === 'cancel' || error === 'close') return false
    throw error
  }
}

const generateTags = async () => {
  if (!currentDesign.value || !canGenerateTags.value || !aiCapabilities.value.TAGS || generatingTags.value || loadingTagGeneration.value || loadingProductTags.value || productTagsLoadFailed.value || form.tagIds.length) return
  const appId = currentDesign.value.product.appId
  const version = tagGenerationVersion
  generatingTags.value = true
  let dispatched = false
  try {
    if (!await confirmTextGenerationCost('TAGS', () => version === tagGenerationVersion && formReady.value)) return
    if (form.tagIds.length) return
    canGenerateTags.value = false
    dispatched = true
    const response = await generateProductTags(appId)
    if (version !== tagGenerationVersion) return
    if (response.code !== 0 || !response.data) throw new Error(t('productTags.generationFailed'))
    applyTagGeneration(response.data)
  } catch (error) {
    if (version !== tagGenerationVersion) return
    showErrorOnce(error, t('productTags.generationFailed'))
    // Read state after a timeout; never retry an ambiguous AI request.
    if (dispatched) await loadTagGeneration(appId, version, true)
  } finally {
    if (version === tagGenerationVersion) generatingTags.value = false
  }
}



const pointsLoading = ref(false)
const pointsLoadFailed = ref(false)
let pointsRevision = 0
let originalPoints = ''
const pointsSnapshot = () => JSON.stringify([form.pointsEnabled, form.redemptionPoints])
const loadPointsRedemption = async (appId: number) => {
  const revision = ++pointsRevision
  pointsLoading.value = true
  pointsLoadFailed.value = false
  form.pointsEnabled = false
  form.redemptionPoints = undefined
  originalPoints = ''
  try {
    const response = await productsApi.getPointsRedemption(appId)
    if (revision !== pointsRevision) return
    if (response.code !== 0 || !response.data) throw new Error('Unable to load redemption configuration')
    form.pointsEnabled = response.data.enabled
    form.redemptionPoints = response.data.itemId == null ? undefined : response.data.points ?? response.data.effectivePoints
    originalPoints = pointsSnapshot()
  } catch {
    if (revision === pointsRevision) pointsLoadFailed.value = true
  } finally {
    if (revision === pointsRevision) pointsLoading.value = false
  }
}

// 加载设计数据
const loadDesign = (design: Design) => {
  sourceAppId.value = null
  currentDesign.value = design
  form.categoryIds = (design.product.categories || []).map(category => category.id)
  displayWeightDraft.value = design.product.storeWeight ?? 20
  
  // 设置表单数据
  form.garminAppUuid = design.product.garminAppUuid || ''
  form.appId = design.product.appId
  void loadPointsRedemption(design.product.appId)
  form.name = design.product.name
  form.names = { ...(design.product.names || {}) }
  delete form.names.en
  form.shortDescription = design.product.shortDescription || ''
  form.description = design.product.description || ''
  form.descriptions = { ...(design.product.descriptions || {}) }
  delete form.descriptions.en
  descriptionLanguage.value = 'en'
  restoreCurrentProductTags()
  form.bundleIds = (design.product.bundles || []).map((bundle: Bundle) => Number(bundle.bundleId))
  
  // 如果已有产品信息，使用现有数据
  if (design.product) {
    form.garminImageUrl = design.product.garminImageUrl || ''
    form.rawImageUrl = design.product.rawImageUrl || ''
    form.previewImageUrl = (design.product as any).previewImageUrl || ''
    form.bannerImageUrl = design.product.bannerImageUrl || ''
    form.garminStoreUrl = design.product.garminStoreUrl || ''
    form.youtubeUrl = design.product.youtubeUrl || ''
    form.paymentMethod = canPublishPaid.value && design.product.payment?.paymentMethod !== 'free'
      ? (design.product.payment?.paymentMethod || 'free')
      : 'free'
    form.trialLasts = normalizeTrialLasts(form.paymentMethod, design.product.trialLasts ?? 0.25)
    form.price = form.paymentMethod === 'free' ? 0 : (design.product.payment?.price ?? 2.49)
    const backendProductImages = (design.product as any).productImages as unknown[] | undefined

    form.productImages = Array.isArray(backendProductImages)
      ? backendProductImages
          .map(normalizeProductImage)
          .filter((item): item is ProductImageItem => item !== null)
          .slice(0, PRODUCT_IMAGE_LIMIT)
      : []
  } else {
    // 重置为默认值
    form.garminImageUrl = ''
    form.rawImageUrl = ''
    form.bannerImageUrl = ''
    form.garminStoreUrl = ''
    form.youtubeUrl = ''
    form.paymentMethod = 'free'
    form.trialLasts = 0.25
    form.price = 0.00
  }
}

// 提交表单
const handleConfirm = async (publish = true) => {
  if (!currentDesign.value || loading.value || uploadingPrimaryImage.value || generatingBanner.value || lifecycleBusy.value) return
  if (!membershipGate.requirePublish()) return
  if (pointsLoading.value || pointsLoadFailed.value) {
    emit('section-change', 'distribution')
    messageStore.error(t('payment.pointsLoadFailed'))
    return
  }
  if (form.pointsEnabled && (!Number.isInteger(form.redemptionPoints) || form.redemptionPoints! < 1 || form.redemptionPoints! > 100000)) {
    emit('section-change', 'distribution')
    messageStore.error(t('payment.pointsInvalid'))
    return
  }

  if (categoriesLoadFailed.value || loadingCategories.value) {
    emit('section-change', 'listing')
    messageStore.error(t('category.loadFailed'))
    return
  }
  if (form.categoryIds.length > 1 || (publish && !form.categoryIds.length)) {
    emit('section-change', 'listing')
    messageStore.error(t('category.publishRequired', { limit: 1 }))
    return
  }

  if (productTagsLoadFailed.value) {
    emit('section-change', 'listing')
    messageStore.error(t('productTags.loadFailed'))
    return
  }

  const valid = await formRef.value?.validate?.().catch((fields: Record<string, unknown>) => {
    emit('section-change', publishSectionForInvalidFields(fields || {}))
    return false
  })
  if (valid === false) return
  updateProductTags(form.tagIds)
  
  // 发布时验证 Garmin 图片；保存详情允许留空
  if (publish && !form.garminImageUrl.trim()) {
    emit('section-change', 'media')
    messageStore.error(t('goLive.enterGarminImageUrl'))
    return
  }
  
  if (!currentDesign.value.product.appId) {
    messageStore.error(t('goLive.productAppIdRequired'))
    return
  }
  const uuid = form.garminAppUuid.trim()
  const shouldSaveUuid = userStore.isAdminUser && uuid !== (currentDesign.value.product.garminAppUuid || '')
  if (shouldSaveUuid && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(uuid)) {
    emit('section-change', 'distribution')
    messageStore.error(t('goLive.invalidAppUuid'))
    return
  }
  try {
    loading.value = true
    if (!publish && !await paymentSettings.value?.saveIfChanged()) {
      emit('section-change', 'distribution')
      return
    }
    if (shouldSaveUuid) {
      try {
        await productsApi.updateAppUuid(currentDesign.value.designUid, uuid)
      } catch (error) {
        showErrorOnce(error, t('common.saveFailed'))
        return
      }
      currentDesign.value.product.garminAppUuid = uuid
      form.garminAppUuid = uuid
    }
    const data: any = {
      name: form.name.trim(),
      names: Object.fromEntries(Object.entries(form.names).map(([language, text]) => [language, text.trim()])),
      shortDescription: form.shortDescription.trim(),
      description: form.description.trim(),
      descriptions: Object.fromEntries(Object.entries(form.descriptions).map(([language, text]) => [language, text.trim()])),
      heroImage: form.garminImageUrl.trim(),
      rawImage: form.rawImageUrl.trim(),
      previewImage: form.previewImageUrl.trim(),
      previewImageUrl: form.previewImageUrl.trim(),
      bannerImage: form.bannerImageUrl.trim(),
      appId: currentDesign.value.product.appId,
      garminStoreUrl: form.garminStoreUrl.trim(),
      youtubeUrl: form.youtubeUrl.trim(),
      categoryIds: form.categoryIds,
      tagIds: form.tagIds,
      bundleIds: form.bundleIds
    }
    if (pointsSnapshot() !== originalPoints) {
      data.pointsRedemption = { enabled: form.pointsEnabled, points: form.redemptionPoints ?? null }
    }
    if (form.productImages.length > 0) {
      data.productImages = toProductImageSelections(form.productImages)
    }
    if (publish) {
      const design = currentDesign.value
      try {
        await productsApi.publish(data)
      } catch (error) {
        if ((error as { code?: number })?.code !== 40921) throw error
        const action = await ElMessageBox.confirm(t('goLive.paymentPackageWarning'), t('goLive.paymentChanged'), {
          type: 'warning',
          confirmButtonText: t('goLive.packageFirst'),
          cancelButtonText: t('goLive.publishWithoutPackage'),
          distinguishCancelAndClose: true,
          closeOnClickModal: false
        }).catch(reason => reason)
        if (currentDesign.value !== design) return
        if (action === 'confirm') emit('package', design)
        if (action !== 'cancel') return
        await productsApi.publish({ ...data, publishWithoutRepackaging: true })
      }
    } else await productsApi.saveDetails(data)
    originalPoints = pointsSnapshot()
    messageStore.success(t('goLive.productUpdated'))
    emit('success')
  } finally {
    loading.value = false
  }
}

const lifecycleBusy = ref(false)
const changeLifecycle = async (action: 'unpublish' | 'regenerate'): Promise<void> => {
  if (!userStore.isAdminUser || !currentDesign.value || lifecycleBusy.value || loading.value) return
  const product = currentDesign.value.product
  lifecycleBusy.value = true
  try {
    if (action === 'unpublish') {
      const oldStoreUrl = product.garminStoreUrl?.trim() || ''
      let canOpenStoreUrl = false
      try {
        canOpenStoreUrl = ['https:', 'http:'].includes(new URL(oldStoreUrl).protocol)
      } catch { /* Missing or invalid links are displayed without navigation. */ }
      await ElMessageBox.confirm(h('div', [
        h('p', t('goLive.unpublishConfirm')),
        h('p', t('goLive.oldGarminListing')),
        canOpenStoreUrl
          ? h('a', { href: oldStoreUrl, target: '_blank', rel: 'noopener noreferrer', style: { overflowWrap: 'anywhere', color: 'var(--el-color-primary)' } }, oldStoreUrl)
          : h('p', { style: { overflowWrap: 'anywhere' } }, oldStoreUrl || t('goLive.noGarminStoreUrl'))
      ]), t('goLive.lifecycle'), {
        type: 'warning',
        confirmButtonText: t('goLive.continueUnpublish'),
        cancelButtonText: t('common.cancel'),
        closeOnClickModal: false
      })
      await ElMessageBox.confirm(t('goLive.unpublishFinalConfirm', { appId: product.appId }), t('goLive.unpublishFinalTitle'), {
        type: 'warning',
        confirmButtonText: t('goLive.unpublish'),
        cancelButtonText: t('common.cancel'),
        confirmButtonClass: 'el-button--danger',
        closeOnClickModal: false,
        autofocus: false
      })
      await productsApi.unpublish(product.appId)
      product.status = 0
    } else {
      await ElMessageBox.confirm(t('goLive.regenerateConfirm'), t('goLive.lifecycle'), { type: 'warning' })
      const response = await productsApi.regenerateAppUuid(product.appId)
      if (!response.data) throw new Error(t('common.saveFailed'))
      product.garminAppUuid = response.data
      if (currentDesign.value?.product === product) form.garminAppUuid = response.data
    }
    product.garminStoreUrl = ''
    if (currentDesign.value?.product === product) form.garminStoreUrl = ''
    messageStore.success(t(action === 'unpublish' ? 'goLive.unpublished' : 'goLive.uuidRegenerated'))
  } catch (error) {
    if (error !== 'cancel' && error !== 'close') showErrorOnce(error, t('common.saveFailed'))
  } finally {
    lifecycleBusy.value = false
  }
}

const copyAppUuid = async (): Promise<void> => {
  try {
    await navigator.clipboard.writeText(form.garminAppUuid)
    ElMessage.success(t('common.copied'))
  } catch (error) {
    showErrorOnce(error, t('common.copyFailed'))
  }
}

const copyAppId = async (): Promise<void> => {
  try {
    await navigator.clipboard.writeText(String(form.appId))
    ElMessage.success(t('common.copied'))
  } catch (caughtError) {
    showErrorOnce(caughtError, t('common.copyFailed'))
  }
}

const copyDesignName = async (): Promise<void> => {
  try {
    await navigator.clipboard.writeText(readName(descriptionLanguage.value))
    ElMessage.success(t('common.copied'))
  } catch (caughtError) {
    showErrorOnce(caughtError, t('common.copyFailed'))
  }
}
const loadCategories = async () => {
  loadingCategories.value = true
  try {
    categories.value = await getBasicCategories()
    categoriesLoadFailed.value = false
  } catch (error) {
    categoriesLoadFailed.value = true
    showErrorOnce(error, t('category.loadFailed'))
  } finally {
    loadingCategories.value = false
  }
}

const loadProductTags = async () => {
  try {
    loadingProductTags.value = true
    const response = await getProductTagsPage()
    if (response.code !== 0 || !Array.isArray(response.data?.list)) {
      throw new Error('Invalid product tag response')
    }
    productTags.value = filterEnabledProductTags(response.data.list)
    productTagsLoadFailed.value = false
    restoreCurrentProductTags()
  } catch (error) {
    console.error('Failed to load product tags:', error)
    productTags.value = []
    form.tagIds = []
    productTagsLoadFailed.value = true
    showErrorOnce(error, t('productTags.loadFailed'))
  } finally {
    loadingProductTags.value = false
  }
}

// 加载Bundle数据
const loadBundles = async () => {
  try {
    loadingBundles.value = true
    const response = await productsApi.getBundles()
    if (response.code === 0 && response.data) {
      bundles.value = response.data
    }
  } catch (error) {
    console.error('Failed to load bundles:', error)
  } finally {
    loadingBundles.value = false
  }
}

onMounted(() => {
  void loadCategories()
  loadProductTags()
  loadBundles()
})

const uploadingPrimaryImage = ref(false)
const removePrimaryImage = (kind: 'hero' | 'raw') => {
  if (!userStore.isAdminUser || loading.value || uploadingPrimaryImage.value) return
  if (kind === 'hero') form.garminImageUrl = ''
  else { form.rawImageUrl = ''; form.previewImageUrl = '' }
}

const handlePrimaryImageChange = async (kind: 'hero' | 'raw', file: UploadFile) => {
  if (!userStore.isAdminUser || loading.value || uploadingPrimaryImage.value || !file.raw) return
  if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.raw.type)) {
    ElMessage.error(t('goLive.uploadImageOnly'))
    return
  }
  const design = currentDesign.value
  uploadingPrimaryImage.value = true
  const overlay = ElLoading.service({ lock: true, text: t('image.productUploading') })
  try {
    const response = await uploadImage(file.raw)
    if (!response.data?.url) throw new Error(t('image.invalidResponse'))
    if (currentDesign.value !== design || !formReady.value) return
    if (kind === 'hero') form.garminImageUrl = response.data.url
    else { form.rawImageUrl = response.data.url; form.previewImageUrl = response.data.url }
  } catch (error) {
    showErrorOnce(error, t('common.uploadFailed'))
  } finally {
    uploadingPrimaryImage.value = false
    overlay.close()
  }
}

const beforeBannerUpload = (file: File) => {
  const isImage = file.type.startsWith('image/')
  const isLe2M = file.size <= 2 * 1024 * 1024
  if (!isImage) {
    ElMessage.error(t('goLive.uploadImageOnly'))
    return false
  }
  if (!isLe2M) {
    ElMessage.error(t('goLive.bannerSizeLimit'))
    return false
  }
  return true
}



const handleBannerChange = async (file: UploadFile) => {
  if (!file || !file.raw) {
    console.warn('Invalid file', file)
    return
  }

  const sizeOk = file.raw.size <= 2 * 1024 * 1024
  if (!sizeOk) {
    ElMessage.error(t('goLive.bannerSizeLimit'))
    return
  }

  const loadingInstance = ElLoading.service({
    lock: true,
    text: t('goLive.uploadingBanner'),
    background: 'rgba(0, 0, 0, 0.7)'
  })

  const reader = new FileReader()
  reader.onload = async (e) => {
    try {
      const dataUrl = e.target?.result as string
      const img = new Image()
      img.onload = async () => {
        if (img.width !== 1440 || img.height !== 720) {
          ElMessage.error(t('goLive.bannerDimensionRequired'))
          loadingInstance.close()
          return
        }
        let uploadedUrl = ''
        if (dataUrl && dataUrl.startsWith('data:')) {
          uploadedUrl = await uploadBase64Image(dataUrl, 'banner')
        } else {
          uploadedUrl = ''
        }
        if (!uploadedUrl) {
          throw new Error(t('goLive.uploadBannerFailed'))
        }
        form.bannerImageUrl = uploadedUrl
        ElMessage.success(t('goLive.bannerUploaded'))
        loadingInstance.close()
      }
      img.onerror = () => {
        ElMessage.error(t('goLive.readBannerImageFailed'))
        loadingInstance.close()
      }
      img.src = dataUrl
    } catch (err) {
      console.error('Failed to upload banner:', err)
      showErrorOnce(err, t('goLive.uploadBannerFailed'))
      loadingInstance.close()
    }
  }
  reader.onerror = (error) => {
    console.error('Error reading banner file', error)
    ElMessage.error(t('goLive.readBannerFileFailed'))
    loadingInstance.close()
  }
  reader.readAsDataURL(file.raw)
}

const removeBannerImage = () => {
  form.bannerImageUrl = ''
}

const bannerConfirmVisible = ref(false)
const bannerCustomPrompt = ref('')
const bannerCreditCost = ref<number | null>(null)
const loadingBannerPrice = ref(false)
const generatingBanner = ref(false)
let bannerGenerationVersion = 0
const invalidateBannerGeneration = () => {
  bannerConfirmVisible.value = false
  bannerCreditCost.value = null
  bannerCustomPrompt.value = ''
  bannerGenerationVersion += 1
  generatingBanner.value = false
}
watch(formReady, (visible) => { if (!visible) invalidateBannerGeneration() })
onBeforeUnmount(() => { formReady.value = false; invalidateBannerGeneration() })

const refreshBanner = async () => {
  if (!currentDesign.value || generatingBanner.value || loadingBannerPrice.value || loading.value || !aiCapabilities.value.BANNER) return
  if (!userStore.editorDevice?.deviceId) { ElMessage.error(t('goLive.bannerDeviceRequired')); return }
  const version = bannerGenerationVersion
  loadingBannerPrice.value = true
  bannerCreditCost.value = null
  try {
    const response = await getAiPrices()
    if (version !== bannerGenerationVersion || !formReady.value) return
    if (response.code !== 0 || !response.data || !Number.isInteger(response.data.BANNER) || response.data.BANNER < 1) throw new Error(t('goLive.aiStatusFailed'))
    aiPrices.value = response.data
    bannerCreditCost.value = response.data.BANNER
    bannerConfirmVisible.value = true
  } catch (error) {
    if (version === bannerGenerationVersion) showErrorOnce(error, t('goLive.aiStatusFailed'))
  } finally { loadingBannerPrice.value = false }
}

// Closing the view stops polling, never the server task.
const followBannerJob = async (
  response: Awaited<ReturnType<typeof productsApi.getLatestBannerGeneration>>,
  productId: number, originalBanner: string, version: number,
) => {
  const isCurrent = () => version === bannerGenerationVersion && formReady.value && currentDesign.value?.product.id === productId
  const deadline = Date.now() + 6 * 60 * 1000
  while (response.data?.status === 'running') {
    const jobId = response.data.id
    await new Promise((resolve) => setTimeout(resolve, 2500))
    if (!isCurrent()) return
    if (Date.now() >= deadline) throw new Error(t('goLive.generateBannerFailed'))
    response = await productsApi.getBannerGeneration(productId, jobId)
  }
  if (!isCurrent() || form.bannerImageUrl !== originalBanner || !response.data) return
  if (response.data.status === 'skipped') return
  if (response.data.status !== 'succeeded' || !response.data.imageUrl?.startsWith('https://')) throw new Error(t('goLive.generateBannerFailed'))
  form.bannerImageUrl = response.data.imageUrl
  currentDesign.value!.product.bannerImageUrl = response.data.imageUrl
  ElMessage.success(t('goLive.bannerGenerated'))
}

const restoreBannerGeneration = async (productId: number) => {
  const version = bannerGenerationVersion
  const originalBanner = form.bannerImageUrl
  generatingBanner.value = true
  try {
    const response = await productsApi.getLatestBannerGeneration(productId)
    if (version !== bannerGenerationVersion || !formReady.value) return
    await followBannerJob(response, productId, originalBanner, version)
  } catch (error) {
    if (version === bannerGenerationVersion) showErrorOnce(error, t('goLive.generateBannerFailed'))
  } finally {
    if (version === bannerGenerationVersion) generatingBanner.value = false
  }
}

const confirmBannerGeneration = async () => {
  if (!bannerConfirmVisible.value || bannerCreditCost.value === null || !formReady.value) return
  if (!currentDesign.value || generatingBanner.value || loading.value || !aiCapabilities.value.BANNER) return
  const deviceId = userStore.editorDevice?.deviceId
  if (!deviceId) {
    ElMessage.error(t('goLive.bannerDeviceRequired'))
    return
  }
  const productId = currentDesign.value.product.id
  const originalBanner = form.bannerImageUrl
  const version = ++bannerGenerationVersion
  generatingBanner.value = true
  try {
    const expectedCreditCost = bannerCreditCost.value
    bannerConfirmVisible.value = false
    let response = await productsApi.generateBanner({ productId, deviceId, customPrompt: bannerCustomPrompt.value.trim() || undefined, expectedCreditCost })
    await followBannerJob(response, productId, originalBanner, version)

  } catch (error) {
    if (version === bannerGenerationVersion) showErrorOnce(error, t('goLive.generateBannerFailed'))
  } finally {
    if (version === bannerGenerationVersion) generatingBanner.value = false
  }
}

const generatingDescription = ref(false)
let descriptionGenerationVersion = 0

const refreshDescription = async () => {
  if (!currentDesign.value || generatingDescription.value || !canGenerateDescription.value) return
  const uid = userStore.userInfo?.id
  if (!uid) {
    ElMessage.error(t('auth.userNotLoggedIn'))
    return
  }
  const pid = currentDesign.value.product.id
  const version = ++descriptionGenerationVersion
  const language = descriptionLanguage.value
  const shortDescription = form.shortDescription.trim()
  const originalDescription = readDescription(language)
  const revision = descriptionRevisions[language] || 0
  const paymentMethod = form.paymentMethod
  const template = getDescriptionTemplate(descriptionConfig.value || {}, paymentMethod, language)
  const stillCurrent = () => version === descriptionGenerationVersion && formReady.value &&
    descriptionLanguages.value.includes(language) && (descriptionRevisions[language] || 0) === revision && readDescription(language) === originalDescription &&
    form.shortDescription.trim() === shortDescription && form.paymentMethod === paymentMethod && getDescriptionTemplate(descriptionConfig.value || {}, paymentMethod, language) === template
  generatingDescription.value = true
  try {
    if (selectedTemplateUsesAi.value && !await confirmTextGenerationCost('DESCRIPTION', stillCurrent)) return
    if (!stillCurrent()) return
    const payload = { ...buildGenerateDescriptionPayload(uid, pid, language as DescriptionTemplateLanguage), paymentMethod, shortDescription }
    const res = await productsApi.generateDescription(payload) as ApiResponse<string>
    if (!stillCurrent()) return
    if (typeof res.data === 'string') {
      writeDescription(language, res.data)
      if (language === 'en') updateProductTags(form.tagIds)
      ElMessage.success(t('goLive.descriptionUpdated'))
    }
  } catch (e) {
    if (version === descriptionGenerationVersion) showErrorOnce(e, t('goLive.generateDescriptionFailed'))
  } finally {
    if (version === descriptionGenerationVersion) generatingDescription.value = false
  }
}

// 定义 show 方法
const show = (design: Design) => {
  invalidateBannerGeneration()
  descriptionGenerationVersion += 1
  generatingDescription.value = false
  tagGenerationVersion += 1
  canGenerateTags.value = false
  generatingTags.value = false
  loadingTagGeneration.value = true
  tagGenerationStatus.value = 'ready'
  loadDesign(design)
  formReady.value = true
  void restoreBannerGeneration(design.product.id)
  void loadTagGeneration(design.product.appId, tagGenerationVersion)
  void loadAiCapabilities()
  void loadDescriptionConfig()
}

// 暴露方法给父组件
defineExpose({
  show
})
</script>

<style scoped src="@/assets/styles/image-remove.css"></style>

<style scoped>

.media-section-heading { display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; }
.media-section-heading .product-image-download-row { margin: 0; }
.download-images-action { color: var(--studio-text-muted); font-size: 12px; font-weight: 400; }

.section-intro { font-size: 13px; color: var(--studio-text-muted); margin: 6px 0 0; line-height: 1.5; }
.publish-save-note { font-size: 11px; color: var(--studio-text-muted); line-height: 1.4; }
.application-identity { margin-top: 24px; border-top: 1px solid var(--studio-border); padding-top: 18px; }
.application-identity summary { cursor: pointer; color: var(--studio-text); font-size: 13px; margin-bottom: 18px; font-weight: 600; }
.application-identity summary span { display: block; margin-top: 3px; font-size: 11px; font-weight: 400; color: var(--studio-text-muted); }

.publish-header { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding-right: 24px; }

.banner-container { position: relative; width: 240px; max-width: 100%; }
.banner-heading-actions { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }
.banner-heading-actions .el-button { margin-left: 0; width: 22px; height: 22px; min-height: 22px; padding: 0; }
.media-banner-card :deep(> .el-form-item__label) { width: 100%; }
.source-design-links {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 16px;
}

/* 表单样式 */
.go-live-form {
  height: 100%;
  overflow-y: auto;
  padding: 20px;
}

.form-tip {
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.product-image-download-row {
  display: flex;
  justify-content: flex-end;
  margin-bottom: 12px;
}

.description-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 8px;
}

.form-tip-margin {
  margin-left: 8px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

/* 图片上传组件样式 */
.image-upload-container {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.upload-title-row {
  display: inline-flex;
  align-items: center;
  column-gap: 4px;
  width: fit-content;
}

.tip-icon-inline {
  font-size: 14px;
  color: var(--el-text-color-secondary);
  cursor: help;
  line-height: 1;
}

.tip-icon {
  position: absolute;
  top: 0;
  right: 0;
  font-size: 14px;
  color: var(--el-text-color-secondary);
  cursor: help;
  z-index: 2;
}

.image-uploader {
  width: 100%;
}

.upload-area {
  width: 160px;
  height: 160px;
  border: 2px dashed var(--el-border-color);
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.3s;
  overflow: hidden;
}

.garmin-area {
  width: 120px;
  height: 120px;
}

.banner-area {
  position: relative;
  width: 240px;
  height: auto;
  aspect-ratio: 2 / 1;
}

.upload-area:hover {
  border-color: var(--el-color-primary);
  background-color: var(--el-fill-color-light);
}

.uploaded-image {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.upload-placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  color: var(--el-text-color-secondary);
}

.upload-icon {
  font-size: 24px;
  color: var(--el-text-color-placeholder);
}

.upload-actions {
  display: flex;
  gap: 8px;
}

.merchant-required-tip {
  display: inline-flex;
  margin-left: 12px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
  vertical-align: middle;
}

.primary-image-editor { position: relative; width: 120px; height: 120px; }
.primary-image-remove { position: absolute; top: 4px; right: 4px; z-index: 1; }
.primary-image-empty { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; color: var(--el-text-color-secondary); }

.primary-image-preview {
  width: 120px;
  height: 120px;
  border: 1px solid var(--studio-border);
  border-radius: var(--studio-radius-md);
  background: var(--studio-surface-soft);
}

/* Keep the two image previews side-by-side without wrapping */
.image-pair {
  display: flex;
  flex-direction: row;
  align-items: flex-start;
  gap: 16px;
  flex-wrap: nowrap;
}
.image-pair .image-upload-container {
  flex: 0 0 auto;
}

/* 响应式调整 */
@media screen and (max-width: 768px) {
  .go-live-form {
    padding: 0;
  }
  .go-live-form :deep(.el-form-item) {
    display: block;
  }
  .go-live-form :deep(.el-form-item__label) {
    width: auto !important;
    justify-content: flex-start;
  }
  .go-live-form :deep(.el-form-item__content) {
    margin-left: 0 !important;
  }
  .image-pair { flex-wrap: wrap; }
  
  .upload-area {
    width: 100%;
    height: 200px;
  }
  .garmin-area {
    width: 120px;
    height: 120px;
  }
  /* Keep banner 2:1 on mobile */
  .banner-area {
    width: 100%;
    height: auto;
  }
}
</style> 
