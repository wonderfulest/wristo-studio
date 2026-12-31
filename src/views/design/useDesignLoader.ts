import { rememberDesignSaveVersion } from '@/engine/services/designSaveVersion'
import { importPackageFonts } from '@/engine/services/importPackageFonts'
import { resolveDesignFonts } from '@/engine/services/resolveDesignFonts'
import { importBitmapFonts } from '@/engine/services/importBitmapFonts'
import { isLocalProject } from '@/auth/guestProject'
import { readLocalProject } from '@/engine/services/guestProjectDraft'
import { useWrtImportProgressStore } from '@/stores/wrtImportProgress'
import { showErrorOnce } from '@/utils/errorMessage'
import { packageFonts, packageFontBuildFiles, packageBitmapChars, packageArchiveExtras } from '@/engine/services/packageAssetRegistry'
import { normalizeSecondTimeZone } from '@/utils/secondTimeZone'
import { migrateWeekdayTokens } from '@/engine/expression/weekdayTokenMigration'
import { nextTick, type Ref } from 'vue'
import { ElMessageBox } from 'element-plus'
import { designApi } from '@/api/wristo/design'
import { useBaseStore } from '@/stores/baseStore'
import { useDesignStore } from '@/stores/designStore'
import { useElementDataStore } from '@/stores/elementDataStore'
import { useFontStore } from '@/stores/fontStore'
import { useHistoryStore } from '@/stores/historyStore'
import { useLayerStore } from '@/stores/layerStore'
import { useMessageStore } from '@/stores/message'
import { usePropertiesStore } from '@/stores/properties'
import { useDataCatalogStore } from '@/stores/dataCatalogStore'
import { useUserStore } from '@/stores/user'
import { useVisualThemeStore } from '@/stores/visualThemeStore'
import { useIconFontStrategyStore } from '@/stores/iconFontStrategyStore'
import { useLayoutGroupStore } from '@/stores/layoutGroupStore'
import { decodeElementConfig } from '@/engine/registry/elementRegistry'
import { addElement, syncElementInstancesFromCanvas } from '@/engine/managers/elementManager'
import { applyOrder, syncLayersFromCanvas } from '@/engine/managers/layerManager'
import { getDataSimulatorEngine } from '@/engine/simulator/dataSimulatorEngine'
import { clearRestoredDesignAssetUrls, readWrtDesignPackage, restoreDesignAssetBundle, WrtDesignPackageError } from '@/engine/services/designAssetBundleService'
import {
  projectDefaultVisualThemeForLoad,
  restoreVisualThemeBaseFieldsForPersistence,
} from '@/engine/services/defaultVisualThemeLoadService'
import { normalizeDataPropertyConfig } from '@/engine/services/dataPropertyConfig'
import { migrateLegacyDateProperties } from '@/engine/services/datePropertyConfig'
import { DATA_NUMBER_FORMAT_AUTO, DEFAULT_MAX_FIELD_LENGTH, normalizeDataNumberFormatMode, normalizeMaxFieldLength } from '@/utils/dataNumberFormat'
import { getDisplayState, normalizeDisplayStates } from '@/utils/displayStates'
import { scaleElementConfig, scaleLayoutGroupConfig, STANDARD_DESIGN_SIZE, type DesignSize } from '@/utils/designScale'
import { clearLayoutGroupProjections, reflowAllLayoutGroups } from '@/engine/layout/studioLayoutController'
import { DEFAULT_BACKGROUND_IMAGE_URL } from '@/elements/decoration/background/background.constants'
import { normalizeLegacyTextFont } from '@/utils/contentFontFallback'
import type { ApiResponse } from '@/types/api/api'
import type { Design, DesignConfig } from '@/types/api/design'
import type { RuntimeDesignConfig } from '@/types/app/config'
import type { AnyElementConfig, BaseElementConfig } from '@/types/elements'
import { hasIconFont } from '@/utils/elementUtils'
import { clearLastEditedElementStyle } from '@/engine/services/elementStyleMemory'

const LAYER_ORDER_WAIT_TIMEOUT_MS = 800

const resolveLoadedIconFontSlug = (elements: AnyElementConfig[]): string => {
  const icon = elements.find((element) => hasIconFont(element as any)) as any
  return String(icon?.iconFont || icon?.fontFamily || '').trim()
}

interface DesignCanvasAdapter {
  updateZoom?: () => void
}

export interface UseDesignLoaderOptions {
  canvasRef: Ref<DesignCanvasAdapter | null>
  waitCanvasReady: (timeout?: number) => Promise<void>
  translate: (key: string) => string
  redirectToDesigns: () => void
  resolveLoadedConfig?: (designId: string, config: RuntimeDesignConfig, setDraftVersion: (version?: number) => void) => Promise<RuntimeDesignConfig>
  onDesignImported?: (designId: string) => void
  onDesignLoaded?: (designId: string) => void
}

export function useDesignLoader(options: UseDesignLoaderOptions) {
  const baseStore = useBaseStore()
  const designStore = useDesignStore()
  const elementDataStore = useElementDataStore()
  const fontStore = useFontStore()
  const historyStore = useHistoryStore()
  const layerStore = useLayerStore()
  const messageStore = useMessageStore()
  const propertiesStore = usePropertiesStore()
  const dataCatalogStore = useDataCatalogStore()
  const userStore = useUserStore()
  const visualThemeStore = useVisualThemeStore()
  const iconFontStrategyStore = useIconFontStrategyStore()
  const layoutGroupStore = useLayoutGroupStore()
  const canvasRef = options.canvasRef
  const waitCanvasReady = options.waitCanvasReady
  const t = options.translate

  let designLoadGeneration = 0
  let designLoadQueue: Promise<void> = Promise.resolve()

  const getCurrentDeviceParams = () => {
    const deviceId = userStore.editorDevice?.deviceId
    return deviceId ? { device: deviceId } : undefined
  }

  const normalizeLayerOrderIds = (orderIds: unknown): string[] => {
    if (!Array.isArray(orderIds)) return []
    const seen = new Set<string>()
    const ids: string[] = []
    orderIds.forEach((id) => {
      const normalized = String(id ?? '').trim()
      if (!normalized || seen.has(normalized)) return
      seen.add(normalized)
      ids.push(normalized)
    })
    return ids
  }

  const getCanvasObjectIds = (): Set<string> => {
    const objects = baseStore.canvas?.getObjects?.() || []
    return new Set(
      objects
        .map((obj: any) => obj?.id)
        .filter((id: unknown) => id !== undefined && id !== null && String(id).trim() !== '')
        .map((id: unknown) => String(id))
    )
  }

  const hasAllOrderableCanvasObjects = (orderIds: string[]): boolean => {
    if (!orderIds.length) return true
    const objectIds = getCanvasObjectIds()
    return orderIds.every((id) => objectIds.has(id))
  }

  const waitForOrderableCanvasObjects = async (orderIds: string[]): Promise<void> => {
    const canvas = baseStore.canvas
    if (!canvas || hasAllOrderableCanvasObjects(orderIds)) return

    await new Promise<void>((resolve) => {
      let settled = false
      let timeoutId: number | null = null
      let frameId: number | null = null

      const cleanup = () => {
        if (timeoutId != null) window.clearTimeout(timeoutId)
        if (frameId != null) window.cancelAnimationFrame(frameId)
        canvas.off?.('object:added', check)
      }

      const finish = () => {
        if (settled) return
        settled = true
        cleanup()
        resolve()
      }

      const check = () => {
        if (hasAllOrderableCanvasObjects(orderIds)) {
          finish()
          return
        }
        frameId = window.requestAnimationFrame(check)
      }

      canvas.on?.('object:added', check)
      timeoutId = window.setTimeout(finish, LAYER_ORDER_WAIT_TIMEOUT_MS)
      frameId = window.requestAnimationFrame(check)
    })
  }

  const isCurrentDesignLoad = (generation: number): boolean => generation === designLoadGeneration

  const enqueueDesignLoad = <T>(operation: () => Promise<T>): Promise<T> => {
    const result = designLoadQueue.then(operation, operation)
    designLoadQueue = result.then(
      () => undefined,
      () => undefined
    )
    return result
  }

  const restoreLayerOrder = async (orderIds: unknown, generation: number): Promise<boolean> => {
    const normalizedOrderIds = normalizeLayerOrderIds(orderIds)
    if (!normalizedOrderIds.length) {
      if (!isCurrentDesignLoad(generation)) return false
      syncLayersFromCanvas()
      return true
    }

    await waitForOrderableCanvasObjects(normalizedOrderIds)
    if (!isCurrentDesignLoad(generation)) return false
    applyOrder(normalizedOrderIds)
    await nextTick()
    if (!isCurrentDesignLoad(generation)) return false
    await new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()))
    if (!isCurrentDesignLoad(generation)) return false
    applyOrder(normalizedOrderIds)
    return true
  }

  const ensureBackgroundElement = (config: Partial<DesignConfig> | null): void => {
    if (!config) return
    const anyConfig: any = config || {}
    const list = (anyConfig.elements || []) as any[]
    const hasBg = list.some((e) => String(e?.eleType ?? e?.type ?? '') === 'background')
    if (hasBg) return

    const legacyBg = anyConfig.backgroundImage
    const hasLegacyBg = legacyBg && typeof legacyBg === 'object' && legacyBg.url
    const bgUrl = hasLegacyBg ? legacyBg.url : DEFAULT_BACKGROUND_IMAGE_URL
    const bgId = hasLegacyBg ? (legacyBg.id ?? null) : null

    const designSpec = designStore.designSpec as any
    const width = Number(designSpec?.width ?? STANDARD_DESIGN_SIZE)
    const height = Number(designSpec?.height ?? width)
    const cx = Number(designSpec?.centerX ?? width / 2)
    const cy = Number(designSpec?.centerY ?? height / 2)

    const bgConfig = {
      id: crypto.randomUUID(),
      eleType: 'background',
      left: cx,
      top: cy,
      originX: 'center',
      originY: 'center',
      imageUrl: bgUrl,
      imageId: bgId,
      width,
      height
    }

    anyConfig.elements = [bgConfig, ...list]
  }

  const getCurrentDesignSize = (): DesignSize => ({
    width: Number(designStore.designSpec.width || STANDARD_DESIGN_SIZE),
    height: Number(designStore.designSpec.height || STANDARD_DESIGN_SIZE)
  })

  const isNear = (a: unknown, b: number, tolerance = 2): boolean => {
    const n = Number(a)
    return Number.isFinite(n) && Math.abs(n - b) <= tolerance
  }

  const isElementAlreadyAtCurrentSize = (element: AnyElementConfig, currentSize: DesignSize): boolean => {
    const anyElement = element as any
    const eleType = String(anyElement?.eleType ?? anyElement?.type ?? '')
    if (eleType !== 'background') return false

    const matchesCurrentSize = isNear(anyElement.width, currentSize.width) && isNear(anyElement.height, currentSize.height)
    const matchesCurrentCenter = isNear(anyElement.left, currentSize.width / 2) && isNear(anyElement.top, currentSize.height / 2)

    return matchesCurrentSize || matchesCurrentCenter
  }

  const scaleElementsFromStoredSize = (elements: AnyElementConfig[]): AnyElementConfig[] => {
    const currentSize = getCurrentDesignSize()
    const standardSize = {
      width: STANDARD_DESIGN_SIZE,
      height: STANDARD_DESIGN_SIZE
    }

    if (currentSize.width === standardSize.width && currentSize.height === standardSize.height) {
      return elements
    }

    return elements.map((element) => {
      if (isElementAlreadyAtCurrentSize(element, currentSize)) {
        return element
      }
      return scaleElementConfig(element, standardSize, currentSize)
    })
  }

  const applyLoadedElementDisplayStates = (elements: AnyElementConfig[]): void => {
    const canvas = baseStore.canvas
    if (!canvas) return

    const displayStatesById = new Map<string, ReturnType<typeof normalizeDisplayStates>>()
    elements.forEach((element) => {
      const id = (element as any)?.id
      if (id == null) return
      displayStatesById.set(String(id), normalizeDisplayStates((element as any).displayStates, element))
    })

    const objects = canvas.getObjects?.() || []
    objects.forEach((obj: any) => {
      const id = obj?.id
      if (id == null) return

      const savedDisplayStates = displayStatesById.get(String(id)) ?? normalizeDisplayStates((elementDataStore.getElementConfig(String(id)) as any)?.displayStates ?? obj.displayStates, elementDataStore.getElementConfig(String(id)) ?? obj)
      const visible = getDisplayState(savedDisplayStates, layerStore.previewMode)

      obj.displayStates = savedDisplayStates
      if (typeof obj.set === 'function') {
        obj.set({ displayStates: savedDisplayStates, visible })
      } else {
        obj.visible = visible
      }
      elementDataStore.patchElement(String(id), { displayStates: savedDisplayStates } as any)
    })

    syncLayersFromCanvas()
    layerStore.applyPreviewVisibility()
    canvas.requestRenderAll?.()
  }

  const applyRuntimeDesignConfig = async (config: RuntimeDesignConfig, generation: number): Promise<boolean> => {
    config = migrateWeekdayTokens(config)
    // Load only fonts referenced by this project; the picker loads the library on demand.
    if (!isCurrentDesignLoad(generation)) return false
    if (Array.isArray(config.elements)) ensureBackgroundElement(config as any)
    const projectedConfig = projectDefaultVisualThemeForLoad(config)
    const migratedDates = Array.isArray(projectedConfig.elements)
      ? migrateLegacyDateProperties(
          { properties: projectedConfig.properties, elements: projectedConfig.elements as any[] },
          (projectedConfig.localization as any)?.appLanguage || 'eng',
          dataCatalogStore.options
        )
      : null
    const loadConfig = migratedDates
      ? ({
          ...projectedConfig,
          properties: migratedDates.properties,
          elements: migratedDates.elements
        } as RuntimeDesignConfig)
      : projectedConfig
    designStore.setWatchfaceIcons(loadConfig.watchfaceIcons)
    propertiesStore.secondTimeZone = normalizeSecondTimeZone(loadConfig.secondTimeZone)
    designStore.setAppLanguage((loadConfig.localization as any)?.appLanguage)
    designStore.setWeatherDescriptionLength((loadConfig.localization as any)?.weatherDescriptionLength)
    designStore.setDataLabelLength((loadConfig.localization as any)?.dataLabelLength)
    if (Array.isArray(loadConfig.elements)) {
      const loadedIconFontSlug = String((loadConfig as any).currentIconFontSlug || resolveLoadedIconFontSlug(loadConfig.elements)).trim()
      if (loadedIconFontSlug) iconFontStrategyStore.setIconFontSlug(loadedIconFontSlug)
      visualThemeStore.hydrate(config.visualThemes, config.elements as unknown as Array<Record<string, unknown>>)
      await resolveDesignFonts(loadConfig, () => isCurrentDesignLoad(generation))
      if (!isCurrentDesignLoad(generation)) return false
      await fontStore.loadFontsForElements(loadConfig.elements as any)
      if (!isCurrentDesignLoad(generation)) return false
    } else {
      await waitCanvasReady()
      if (!isCurrentDesignLoad(generation)) return false
      visualThemeStore.hydrate(loadConfig.visualThemes)
      designStore.customizationDisabled = false
      designStore.onDeviceSettingsEnabled = true
      designStore.setConnectIqSettingsExcludedDataTypeValues([])
      propertiesStore.clearProperties()
      propertiesStore.textCase = 0
      propertiesStore.bitmapMode = true
      propertiesStore.dataNumberFormat = DATA_NUMBER_FORMAT_AUTO
      propertiesStore.maxFieldLength = DEFAULT_MAX_FIELD_LENGTH
      elementDataStore.clearAll()
      layoutGroupStore.clear()
      clearLayoutGroupProjections()
      baseStore.canvas?.requestRenderAll()
      historyStore.saveInitial()
      return true
    }

    designStore.customizationDisabled = loadConfig.customizationDisabled === true
    designStore.onDeviceSettingsEnabled = loadConfig.onDeviceSettingsEnabled !== false
    designStore.setConnectIqSettingsExcludedDataTypeValues(
      loadConfig.connectIqSettingsExcludedDataTypeValues,
    )

    if (loadConfig.properties) {
      const normalizedDataProperties = normalizeDataPropertyConfig(loadConfig, dataCatalogStore.options)
      propertiesStore.loadDataPropertyConfig(
        normalizedDataProperties.properties,
        normalizedDataProperties.dataOptions,
      )
      if (normalizedDataProperties.issues.length > 0) {
        console.warn('Design data property normalization issues:', normalizedDataProperties.issues)
      }
    }
    const runtimeElements = (loadConfig.elements as AnyElementConfig[]).map((element) => {
      const record = element as unknown as Record<string, unknown>
      if (record.eleType === 'hourHand' && record.fourthMode != null) {
        return { ...element, eleType: 'fourthHand' } as AnyElementConfig
      }
      if (record.fontSource !== 'system') return element
      const normalized = normalizeLegacyTextFont(record, {
        family: 'roboto-condensed-regular',
        size: Number(record.fontSize || 18),
      })
      const {
        fontSource: _fontSource,
        systemFont: _systemFont,
        systemFontPrecision: _systemFontPrecision,
        previewFontSlug: _previewFontSlug,
        assetFontFamily: _assetFontFamily,
        assetFontSize: _assetFontSize,
        ...rest
      } = record
      return { ...rest, ...normalized } as unknown as AnyElementConfig
    })
    visualThemeStore.syncColorProperties(propertiesStore.allProperties)

    propertiesStore.textCase = 0
    propertiesStore.bitmapMode = true
    propertiesStore.dataNumberFormat = DATA_NUMBER_FORMAT_AUTO
    propertiesStore.maxFieldLength = DEFAULT_MAX_FIELD_LENGTH

    if ([0, 1, 2, 3].includes(Number(loadConfig.textCase))) {
      propertiesStore.textCase = Number(loadConfig.textCase) === 3 ? 0 : Number(loadConfig.textCase)
    }
    if (typeof loadConfig.bitmapMode === 'boolean') {
      propertiesStore.bitmapMode = loadConfig.bitmapMode
    }
    propertiesStore.dataNumberFormat = normalizeDataNumberFormatMode(loadConfig.dataNumberFormat)
    propertiesStore.maxFieldLength = normalizeMaxFieldLength(loadConfig.maxFieldLength)

    await waitCanvasReady()
    if (!isCurrentDesignLoad(generation)) return false
    elementDataStore.clearAll()

    const scaledElements = scaleElementsFromStoredSize(runtimeElements as any)
    if (!(await loadElements(scaledElements, generation)) || !isCurrentDesignLoad(generation)) return false
    restoreVisualThemeBaseFieldsForPersistence(
      scaledElements.filter(element => elementDataStore.getElementConfig(element.id)),
      config.elements,
    ).forEach(element => elementDataStore.upsertElement(element))
    layoutGroupStore.clear()
    clearLayoutGroupProjections()
    if (Array.isArray(loadConfig.layoutGroups) && loadConfig.layoutGroups.length > 0) {
      const currentSize = getCurrentDesignSize()
      const storedSize = { width: STANDARD_DESIGN_SIZE, height: STANDARD_DESIGN_SIZE }
      const scaledGroups = currentSize.width === STANDARD_DESIGN_SIZE && currentSize.height === STANDARD_DESIGN_SIZE
        ? loadConfig.layoutGroups
        : loadConfig.layoutGroups.map((group) => scaleLayoutGroupConfig(group, storedSize, currentSize))
      try {
        layoutGroupStore.hydrate(scaledGroups, scaledElements)
        reflowAllLayoutGroups()
      } catch (error) {
        layoutGroupStore.clear()
        clearLayoutGroupProjections()
        void ElMessageBox.alert(
          error instanceof Error ? error.message : String(error),
          'Invalid layout groups',
          { type: 'error' },
        )
      }
    }
    applyLoadedElementDisplayStates(scaledElements)
    canvasRef.value?.updateZoom?.()

    if (!(await restoreLayerOrder(loadConfig.orderIds, generation)) || !isCurrentDesignLoad(generation)) return false
    applyLoadedElementDisplayStates(scaledElements)
    reflowAllLayoutGroups()

    await new Promise<void>((resolve, reject) =>
      window.setTimeout(() => {
        void (async () => {
          try {
            if (!isCurrentDesignLoad(generation)) {
              resolve()
              return
            }
            getDataSimulatorEngine().updateCanvas()
            reflowAllLayoutGroups()
            await restoreLayerOrder(loadConfig.orderIds, generation)
            resolve()
          } catch (error) {
            reject(error)
          }
        })()
      }, 0)
    )
    if (!isCurrentDesignLoad(generation)) return false
    historyStore.saveInitial()
    return true
  }

  const clearEditableDesignCanvas = async (generation: number, includeBackground = false): Promise<boolean> => {
    const canvas = baseStore.canvas
    if (!canvas || !isCurrentDesignLoad(generation)) return false

    layoutGroupStore.clear()
    clearLayoutGroupProjections()

    canvas.discardActiveObject?.()
    const objects = canvas.getObjects?.() || []
    const preservedTypes = includeBackground ? ['global'] : ['global', 'background']
    objects.filter((object: any) => !preservedTypes.includes(String(object?.eleType ?? ''))).forEach((object: any) => canvas.remove?.(object))
    elementDataStore.clearAll()
    syncElementInstancesFromCanvas((canvas.getObjects?.() || []) as any)
    syncLayersFromCanvas()
    canvas.requestRenderAll?.()
    await nextTick()
    return isCurrentDesignLoad(generation)
  }

  const prepareProjectCanvas = async (generation: number): Promise<boolean> => {
    await waitCanvasReady()
    if (!isCurrentDesignLoad(generation)) return false
    if (!(await clearEditableDesignCanvas(generation, true))) return false
    propertiesStore.clearProperties()
    return true
  }

  const importWrtDesign = async (file: File): Promise<boolean> => {
    const importProgress = useWrtImportProgressStore()
    if (importProgress.active) return false
    importProgress.begin(file.name)
    baseStore.setDesignLoading(true)
    const generation = ++designLoadGeneration
    let packageRead = false
    let applied = false
    try {
      await enqueueDesignLoad(async () => {
        if (!isCurrentDesignLoad(generation)) return
        const currentDesignId = baseStore.id || designStore.id
        if (!currentDesignId) {
          messageStore.warning(t('editor.saveDesignFirst'))
          return
        }
        const currentDesignName = designStore.watchFaceName || baseStore.watchFaceName
        const imported = await readWrtDesignPackage(file, progress => {
          if (isCurrentDesignLoad(generation)) importProgress.update(progress)
        })
        packageRead = true
        await importPackageFonts(imported.config, () => isCurrentDesignLoad(generation))
        await importBitmapFonts(imported.config, () => isCurrentDesignLoad(generation))
        importProgress.finalize('applying')
        const fontStore = useFontStore()
        for (const [slug, font] of packageFonts) {
          fontStore.loadedFonts.delete(slug)
          fontStore.registerServerFont(font)
        }
        clearLastEditedElementStyle()
        const clearImportedUrlsIfStale = (): boolean => {
          if (isCurrentDesignLoad(generation)) return false
          clearRestoredDesignAssetUrls()
          return true
        }
        if (clearImportedUrlsIfStale()) return
        baseStore.setDesignLoading(true)
        // readWrtDesignPackage clears the previous package only after validation, then owns these new URLs.
        // They are released on unmount or by the next successful package read.
        if (!(await clearEditableDesignCanvas(generation)) || clearImportedUrlsIfStale()) return

        if (
          !(await applyRuntimeDesignConfig(
            {
              ...imported.config,
              designId: currentDesignId,
              name: currentDesignName
            },
            generation
          ))
        ) {
          if (clearImportedUrlsIfStale()) return
          return
        }
        if (clearImportedUrlsIfStale()) return
        applied = true
        historyStore.markImported()
        messageStore.success(t('editor.wrtImported'))
      })
    } catch (error) {
      if (!isCurrentDesignLoad(generation)) {
        if (packageRead) clearRestoredDesignAssetUrls()
        return false
      }
      if (error instanceof WrtDesignPackageError) {
        showErrorOnce(error, t(`editor.wrtImport.${error.code}`))
      } else {
        console.error('导入 .wrt 设计失败:', error)
        showErrorOnce(error, t('editor.wrtImport.failed'))
      }
    } finally {
      if (isCurrentDesignLoad(generation)) {
        importProgress.finish()
        baseStore.setDesignLoading(false)
        if (applied) options.onDesignImported?.(baseStore.id)
      }
    }
    return applied
  }

  // 加载设计配置
  const loadDesign = async (designUid: string) => {
    baseStore.isProductPublished = false
    const generation = ++designLoadGeneration
    const importProgress = useWrtImportProgressStore()
    importProgress.begin('', 'load')
    clearLastEditedElementStyle()
    baseStore.setDesignLoading(true)
    try {
      await enqueueDesignLoad(async () => {
        if (!isCurrentDesignLoad(generation)) return
        if (isLocalProject(designUid)) {
          const config = await readLocalProject(designUid)
          if (!config) throw new Error('Local design could not be found in this browser')
          if (!isCurrentDesignLoad(generation)) return
          if (!(await prepareProjectCanvas(generation))) return
          baseStore.id = designUid
          designStore.id = designUid
          baseStore.appId = -1
          baseStore.setWatchFaceName(config.name)
          designStore.setWatchFaceName(config.name)
          if (await applyRuntimeDesignConfig(config, generation)) options.onDesignLoaded?.(designUid)
          return
        }
        const response: ApiResponse<Design> = await designApi.getDesignByUid(designUid, getCurrentDeviceParams())
        if (!isCurrentDesignLoad(generation)) return
        if (!response.data) {
          messageStore.error(t('design.notFound'))
          options.redirectToDesigns()
          return
        }
        const designData = response.data
        importProgress.fileName = designData.name
        const config: Partial<DesignConfig> = (designData.configJson as DesignConfig) ?? {}
        if (!designData.assetBundleUrl) {
          clearRestoredDesignAssetUrls()
          packageFonts.clear()
          packageFontBuildFiles.clear()
          packageBitmapChars.clear()
          packageArchiveExtras.files.clear()
          packageArchiveExtras.productImages = []
          packageArchiveExtras.preview = undefined
        }
        const restoredConfig = await restoreDesignAssetBundle(config as unknown as RuntimeDesignConfig, {
          assetBundleUrl: designData.assetBundleUrl,
          onProgress: progress => {
            if (isCurrentDesignLoad(generation)) importProgress.update(progress)
          },
        })
        if (!isCurrentDesignLoad(generation)) return
        const fontStore = useFontStore()
        for (const [slug, font] of packageFonts) {
          fontStore.loadedFonts.delete(slug)
          fontStore.registerServerFont(font)
        }

        baseStore.id = designUid
        designStore.id = designUid
        baseStore.setWatchFaceName(designData.name)
        designStore.setWatchFaceName(designData.name)
        baseStore.appId = designData.product?.appId || -1
        baseStore.isProductPublished = designData.product?.status === 1 && !!designData.product.lastGoLive
        importProgress.finalize('applying')
        const projectConfig = { ...restoredConfig, designId: designUid, name: designData.name }
        let draftVersion: number | undefined
        const selectedConfig = options.resolveLoadedConfig
          ? await options.resolveLoadedConfig(designUid, projectConfig, version => { draftVersion = version })
          : projectConfig
        if (!isCurrentDesignLoad(generation)) return
        if (!(await prepareProjectCanvas(generation))) return
        if (await applyRuntimeDesignConfig(selectedConfig, generation)) {
          // A restored local draft did not originate from this server version.
          rememberDesignSaveVersion(designUid, selectedConfig === projectConfig ? designData.version : draftVersion)
          options.onDesignLoaded?.(designUid)
        }
      })
    } catch (error) {
      if (!isCurrentDesignLoad(generation)) return
      console.error('加载设计失败:', error)
      showErrorOnce(error, '加载设计失败')
    } finally {
      if (isCurrentDesignLoad(generation)) {
        importProgress.finish()
        baseStore.setDesignLoading(false)
      }
    }
  }

  const loadElements = async (elements: AnyElementConfig[], generation: number): Promise<boolean> => {
    const elementDataStore = useElementDataStore()
    for (const element of elements) {
      if (!isCurrentDesignLoad(generation)) return false
      let loadingElementId = element.id
      try {
        const decodedElement = decodeElementConfig(element)
        if (!decodedElement) {
          console.warn(`Unknown element type: ${element.eleType}`)
          messageStore.warning(`已跳过未知的元素类型:${element.eleType}`)
          continue
        }

        // 确保 id 存在，满足 BaseElementConfig 的类型要求
        const config = {
          ...decodedElement,
          id: decodedElement.id ?? element.id ?? crypto.randomUUID()
        } as BaseElementConfig

        loadingElementId = config.id

        // 将业务配置写入 ElementDataStore，作为权威数据源之一
        elementDataStore.upsertElement(config as any)

        // 新版 Registry：通过 ElementHandler.add(config) 创建元素，由调用方保证 eleType 一致
        const addedElement = await addElement(element.eleType as any, config as any)
        if (!isCurrentDesignLoad(generation)) {
          const canvas = baseStore.canvas
          if (addedElement && canvas?.getObjects?.().includes(addedElement as any)) {
            canvas.remove?.(addedElement as any)
          }
          return false
        }
      } catch (error) {
        if (!isCurrentDesignLoad(generation)) return false
        if (loadingElementId != null) {
          elementDataStore.removeElement(loadingElementId)
          const canvas = baseStore.canvas
          const partialElements = canvas?.getObjects?.().filter(object => String((object as any).id) === String(loadingElementId)) || []
          partialElements.forEach(object => canvas?.remove(object))
        }
        console.error('已跳过加载失败的元素:', element, error)
        const name = (element as any)?.name || element.eleType || '未知元素'
        messageStore.warning(`已跳过加载失败的元素「${name}」`)
      }
    }
    return true
  }
  const dispose = (): void => {
    useWrtImportProgressStore().finish()
    baseStore.setDesignLoading(false)
    designLoadGeneration += 1
    clearLastEditedElementStyle()
    clearRestoredDesignAssetUrls()
  }

  return {
    loadDesign,
    importWrtDesign,
    applyRuntimeDesignConfig,
    loadElements,
    isCurrentDesignLoad,
    dispose
  }
}
