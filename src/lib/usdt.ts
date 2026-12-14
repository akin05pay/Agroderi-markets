// Separate from agricultural observations. This rate is never a historical conversion.
export const feeds = {
  Binance: "https://data-api.binance.vision/api/v3/ticker/24hr?symbol=USDTBRL",
  CoinGecko:
    "https://api.coingecko.com/api/v3/simple/price?ids=tether&vs_currencies=brl&include_last_updated_at=true&include_24hr_change=true",
} as const
export type UsdtRate = {
  pair: "USDT/BRL"
  source: keyof typeof feeds
  price: number
  change24h: number | null
  observedAt: number
}
export const rateLifetime = 5 * 60_000
export function validRate(rate: UsdtRate | null, now = Date.now()): rate is UsdtRate {
  return (
    !!rate &&
    rate.pair === "USDT/BRL" &&
    Object.hasOwn(feeds, rate.source) &&
    Number.isFinite(rate.price) &&
    rate.price > 0 &&
    (rate.change24h === null || Number.isFinite(rate.change24h)) &&
    Number.isSafeInteger(rate.observedAt) &&
    rate.observedAt <= now &&
    now - rate.observedAt < rateLifetime
  )
}
