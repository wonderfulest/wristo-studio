import { getActivePinia } from 'pinia'
import { useDesignStore } from '@/stores/designStore'

const samples = {
  short: ['Clr', 'Rain', 'Cldy', 'Clr'],
  medium: ['Clear', 'Rainy', 'Cloudy', 'Clear'],
  long: ['Clear Skies', 'Rainy Skies', 'Cloudy Skies', 'Clear Skies'],
}

export function weatherPreview(original: string, day = 0): string {
  const length = getActivePinia() ? useDesignStore().weatherDescriptionLength : 'auto'
  return samples[length as keyof typeof samples]?.[day] ?? original
}
