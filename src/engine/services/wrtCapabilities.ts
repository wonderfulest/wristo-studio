export const IMAGE_SEQUENCE_FEATURE = 'image-sequence-v1'
export function hasImageSequence(config: { elements?: readonly any[] }): boolean { return Boolean(config.elements?.some(element => element.eleType === 'imageSequence')) }
import { usesGoalProgress } from '@/elements/decoration/dynamicImage/dynamicImage.goal'

export const VISUAL_THEME_DYNAMIC_IMAGES_FEATURE = 'visual-theme-dynamic-images-v1'
export function hasVisualThemeDynamicImages(config: { visualThemes?: { themes?: readonly any[] } }): boolean {
  return Boolean(config.visualThemes?.themes?.some(theme => Object.values(theme.dynamicImages ?? {}).some(items => Object.keys(items as object).length > 0)))
}

export const BITMAP_DATA_FEATURE = 'bitmap-data-v1'
export function hasBitmapData(config: { elements?: readonly any[] }): boolean {
  return Boolean(config.elements?.some(element => element.eleType === 'data' && element.fontRenderType === 'bitmap'))
}

export const GOAL_PROGRESS_IMAGES_FEATURE = 'goal-progress-images-v1'
export function hasGoalProgressImages(config: { elements?: readonly any[] }): boolean {
  return Boolean(config.elements?.some(element => element.eleType === 'dynamicImage' && usesGoalProgress(element)))
}
export function validateWrtCapabilities(manifest: { version: number; requiredFeatures?: unknown }, config: { elements?: readonly any[]; visualThemes?: { themes?: readonly any[] } }): string[] {
  const errors: string[] = []
  const features = manifest.requiredFeatures ?? []
  if (!Array.isArray(features) || features.some(feature => ![IMAGE_SEQUENCE_FEATURE, GOAL_PROGRESS_IMAGES_FEATURE, BITMAP_DATA_FEATURE, VISUAL_THEME_DYNAMIC_IMAGES_FEATURE].includes(feature))) errors.push('This WRT requires unsupported features. Update Wristo Studio.')
  if (hasGoalProgressImages(config) && (manifest.version < 3 || !Array.isArray(features) || !features.includes(GOAL_PROGRESS_IMAGES_FEATURE))) errors.push('Goal progress images require WRT v3 and goal-progress-images-v1 support.')
  if (hasBitmapData(config) && (manifest.version < 3 || !Array.isArray(features) || !features.includes(BITMAP_DATA_FEATURE))) errors.push('Bitmap data requires WRT v3 and bitmap-data-v1 support.')
  if (hasVisualThemeDynamicImages(config) && (manifest.version < 3 || !Array.isArray(features) || !features.includes(VISUAL_THEME_DYNAMIC_IMAGES_FEATURE))) errors.push("Theme frame images require WRT v3 and visual-theme-dynamic-images-v1 support.")
  if (hasImageSequence(config) && (manifest.version < 3 || !Array.isArray(features) || !features.includes(IMAGE_SEQUENCE_FEATURE))) errors.push('Image sequences require WRT v3 and image-sequence-v1 support.')
  return errors
}
