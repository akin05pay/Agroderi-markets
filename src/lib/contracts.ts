import { precision, readAmount } from "./barter"
import type { Unit } from "./products"

export const instruments = ["spot", "forward", "option", "swap", "future"] as const
export type Instrument = (typeof instruments)[number]
export type Currency = "BRL" | "USD" | "USDT"
export type Terms = {
  instrument: Instrument
  long: boolean
  unit: Unit
  quantity: string
  lotSize: string
  price: string
  final: string
  option: "call" | "put"
  premium: string
  currency: Currency
  usdBrl: string
  usdtBrl: number | null
}

function scaled(raw: string, places: number, scale: number, allowZero = false) {
  if (allowZero && /^0+([.,]0{1,4})?$/.test(raw.trim())) return 0n
  const n = readAmount(raw, places)
  if (!n) return null
  const value = Math.round(n * scale)
  return Number.isSafeInteger(value) ? BigInt(value) : null
}

function roundRatio(value: bigint, divisor: bigint, scale: bigint) {
  const abs = value < 0n ? -value : value
  const rounded = (abs * scale + divisor / 2n) / divisor
  if (rounded > BigInt(Number.MAX_SAFE_INTEGER)) return null
  return Number(value < 0n ? -rounded : rounded) / Number(scale)
}

type Rates = Pick<Terms, "currency" | "usdtBrl" | "usdBrl">
function converter({ currency, usdtBrl, usdBrl }: Rates) {
  if (!usdtBrl || usdtBrl <= 0 || !Number.isSafeInteger(Math.round(usdtBrl * 1e6))) return null
  const tether = BigInt(Math.round(usdtBrl * 1e6))
  if (!tether) return null
  const fx = currency === "BRL" ? 1000000n : currency === "USDT" ? tether : scaled(usdBrl, 6, 1e6)
  if (!fx) return null
  // All legs share a single scenario FX rate. Net in the original currency,
  // then round BRL and USDT independently, never from an already rounded leg.
  return (value: bigint, units: bigint, perUnit = false) => {
    const raw = value * units * fx
    const brl = roundRatio(raw, 10000n * 1000n * 1000000n, perUnit ? 1000000n : 100n)
    const usdt = roundRatio(raw, 10000n * 1000n * tether, 1000000n)
    if (brl === null || usdt === null) return null
    return { brl, usdt }
  }
}

export function unitQuote(price: string, rates: Rates) {
  const value = scaled(price, 4, 10000)
  const convert = converter(rates)
  if (!value || !convert) return null
  const amount = convert(value, 1000n, true)
  return amount?.brl && amount.usdt ? amount : null
}

// For a swap, final is the period average. Futures use cumulative variation.
export function simulateContract(input: Terms) {
  const { instrument, unit, long } = input
  const future = instrument === "future"
  const option = instrument === "option"
  const spot = instrument === "spot"
  const quantity = scaled(input.quantity, future ? 0 : precision(unit), future ? 1 : 1000)
  const size = future ? scaled(input.lotSize, precision(unit), 1000) : 1n
  const entry = scaled(input.price, 4, 10000)
  const end = spot ? 0n : scaled(input.final, 4, 10000, true)
  const premium = option ? scaled(input.premium, 4, 10000) : 0n
  if (!quantity || !size || !entry || end === null || premium === null) return null
  const money = converter(input)
  if (!money) return null
  const volume = quantity * size
  if (volume > BigInt(Number.MAX_SAFE_INTEGER)) return null
  const diff = end - entry
  const exercise = !option ? 0n : input.option === "call" ? diff : -diff
  const intrinsic = exercise > 0n ? exercise : 0n
  const payoff = option ? intrinsic - premium : diff
  const result = money(spot ? entry : long ? payoff : -payoff, volume)
  const quote = money(entry, 1000n, true)
  const scenario = money(end, 1000n, true)
  const notional = money(entry, volume)
  const totalPremium = money(premium, volume)
  const exerciseValue = money(intrinsic, volume)
  if (
    !result ||
    !quote ||
    !quote.brl ||
    !quote.usdt ||
    !scenario ||
    !notional ||
    !totalPremium ||
    !exerciseValue
  )
    return null
  return {
    result,
    quote,
    scenario,
    notional,
    totalPremium,
    exerciseValue,
    volume: Number(volume) / 1000,
  }
}
