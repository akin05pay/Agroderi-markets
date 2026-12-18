import { z } from "zod"
import { feeds, validRate, type UsdtRate } from "./usdt"

const decimal = z
  .string()
  .regex(/^[+-]?\d+(?:\.\d+)?$/)
  .transform(Number)
const spot = z.object({
  symbol: z.literal("USDTBRL"),
  lastPrice: decimal,
  priceChangePercent: decimal,
  closeTime: z.number().int(),
})
const aggregate = z.object({
  tether: z.object({
    brl: z.number(),
    brl_24h_change: z.number().nullish(),
    last_updated_at: z.number().int(),
  }),
})

export function parseRate(
  source: UsdtRate["source"],
  data: unknown,
  now = Date.now(),
): UsdtRate | null {
  const pair = "USDT/BRL"
  let rate: UsdtRate
  if (source === "Binance") {
    const result = spot.safeParse(data)
    if (!result.success) return null
    const { lastPrice, closeTime, priceChangePercent } = result.data
    rate = { pair, source, price: lastPrice, change24h: priceChangePercent, observedAt: closeTime }
  } else {
    const result = aggregate.safeParse(data)
    if (!result.success) return null
    const { brl, last_updated_at, brl_24h_change } = result.data.tether
    rate = {
      pair,
      source,
      price: brl,
      change24h: brl_24h_change ?? null,
      observedAt: last_updated_at * 1000,
    }
  }
  return validRate(rate, now) ? rate : null
}

export async function currentRate(request = fetch) {
  for (const source of ["Binance", "CoinGecko"] as const) {
    try {
      const response = await request(feeds[source], {
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(3500),
      })
      if (!response.ok) continue
      const rate = parseRate(source, await response.json())
      if (rate) return rate
    } catch {
      // A timeout, network error or invalid payload must not block the agricultural terminal.
    }
  }
  return null
}
