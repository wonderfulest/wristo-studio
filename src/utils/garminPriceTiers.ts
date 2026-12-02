// USD tiers supplied for Garmin official payment.
export const garminPriceTiers = [
  ...Array.from({ length: 33 }, (_, index) => 2 + index * 0.25),
  ...Array.from({ length: 40 }, (_, index) => 11 + index),
  60, 70, 80, 90, 100,
]
export const normalizeGarminPrice = (price: number | null | undefined) =>
  price != null && garminPriceTiers.includes(price) ? price : 2
