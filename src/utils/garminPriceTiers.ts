// Wristo single-face catalog prices. Paddle applies its own minimum at checkout.
export const garminPriceTiers = [0.99, 1.49, 1.99, 2.49, 2.99, 3.49, 3.99, 4.99, 5.99]

export const normalizeGarminPrice = (price: number | null | undefined) => {
  if (price == null || !Number.isFinite(price) || price <= 0) return 1.99
  const cents = Math.round(price * 100)
  const distance = (tier: number) => Math.abs(Math.round(tier * 100) - cents)
  return garminPriceTiers.reduce((best, tier) => distance(tier) < distance(best) ? tier : best)
}
