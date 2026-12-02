// Garmin pricingModels USD tiers verified on 2026-12-02; also used for WPay.
// Build in cents to avoid floating-point increments.
export const garminPriceTiers = [
  199,
  ...Array.from({ length: 8 }, (_, index) =>
    [25, 49, 75, 99].map(cents => (index + 2) * 100 + cents),
  ).flat(),
  ...Array.from({ length: 40 }, (_, index) => (index + 10) * 100 + 99),
  5999, 6999, 7999, 8999, 9999,
].map(cents => cents / 100)
export const normalizeGarminPrice = (price: number | null | undefined) =>
  price != null && garminPriceTiers.includes(price) ? price : 1.99
