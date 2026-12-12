export const roles = ['hourHand', 'minuteHand', 'secondHand'] as const
type Source = { eleType?: string; imageUrl?: string | null; assetId?: number | null }

export function uniqueHands<T extends { eleType?: string }>(elements: T[]) {
  return roles.map(role => {
    const matches = elements.filter(item => item.eleType === role)
    return matches.length === 1 ? matches[0] : undefined
  })
}

export function handSet(elements: Source[]) {
  const hands = uniqueHands(elements)
  if (hands.some(hand => !hand?.imageUrl)) return null
  return hands.map((hand, index) => ({
    eleType: roles[index],
    imageUrl: hand!.imageUrl!,
    assetId: hand!.assetId ?? null,
  }))
}
export type HandSet = NonNullable<ReturnType<typeof handSet>>
