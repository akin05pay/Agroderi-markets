// Standalone practice exchange. No external quotes, payments, wallet providers or order routes.
import { z } from "zod"
import { ids, type Product } from "./products"
import { instruments } from "./contracts"

export const channels = [
  "Pix",
  "Card",
  "MetaMask",
  "WalletConnect",
  "Trust Wallet",
  "Coinbase Wallet",
] as const
export type Channel = (typeof channels)[number]
export const paperKey = "agroderi.practice.v1"
export const maxPrice = 100_000_000
const product = z.enum(ids)
const cents = z.int().positive().max(maxPrice)
const count = z.int().positive().max(10000)
const rate = z.number().min(0.000001).max(1000000)
const balance = z.int().nonnegative()
const market = z.object({
  start: cents,
  ticks: z.array(cents).min(1).max(80),
})
const ticket = z.object({
  product,
  kind: z.enum(instruments),
  buy: z.boolean(),
  quantity: count,
  lot: count,
  put: z.boolean(),
  strike: cents,
  premium: cents,
  duration: z.union([z.literal(30), z.literal(60), z.literal(120)]),
})
const position = ticket.extend({
  id: z.int().positive(),
  entry: cents,
  reserve: z.int().positive(),
  elapsed: balance,
  sum: balance,
})
const fill = z.object({
  position,
  exit: cents,
  pnl: z.int(),
  reason: z.enum(["closed", "expired", "limit"]),
})
const transfer = z.object({
  source: z.enum([...channels, "AGD", "USDT"]),
  amount: cents,
})
// Balances are backed by integer BRL cents. The two hypothetical conversion
// rates are immutable for the session, so round-tripping never creates funds.
const account = z
  .object({
    cash: balance,
    agd: balance,
    usdt: balance,
    agdRate: rate,
    usdtRate: rate,
    next: z.int().positive(),
    realized: z.int(),
    transfers: z.array(transfer).max(20),
    markets: z.partialRecord(product, market),
    positions: z.array(position).max(20),
    history: z.array(fill).max(50),
  })
  .refine((a) =>
    a.positions.every((p) => a.markets[p.product] && p.id < a.next && p.elapsed <= p.duration),
  )
export type Paper = z.infer<typeof account>
export type Ticket = z.infer<typeof ticket>
export type Position = z.infer<typeof position>
export type Market = z.infer<typeof market>
export function restorePaper(raw: string | null) {
  if (!raw) return null
  try {
    return account.safeParse(JSON.parse(raw)).data ?? null
  } catch {
    return null
  }
}
export type Action =
  | { type: "fund"; channel: Channel; amount: number; agdRate: number; usdtRate: number }
  | { type: "convert"; to: "AGD" | "USDT" }
  | { type: "start"; product: Product; price: number }
  | { type: "tick"; moves: Partial<Record<Product, number>> }
  | { type: "open"; ticket: Ticket }
  | { type: "close"; id: number }
  | { type: "reset" }

export const lastTick = (m: Market) => m.ticks[m.ticks.length - 1]

export function randomMove(rng = Math.random) {
  const n = Math.floor(rng() * 10)
  return n < 5 ? n - 5 : n - 4
}

export function movements(a: Paper, active: Product) {
  const symbols = new Set([active, ...a.positions.map((p) => p.product)])
  return Object.fromEntries([...symbols].map((id) => [id, randomMove()]))
}

// Full training collateral, no borrowing. Spot sells only close owned lots.
export function prepare(a: Paper, order: Ticket): Position | null {
  const m = a.markets[order.product]
  if (!m || !ticket.safeParse(order).success || a.positions.length >= 20) return null
  const entry = lastTick(m)
  const { kind, buy, lot, quantity, put, strike, premium } = order
  if ((kind === "spot" && !buy) || (kind !== "future" && lot !== 1) || quantity * lot > 1_000_000)
    return null
  const perUnit = kind !== "option" ? entry : buy ? premium : put ? strike : entry
  const reserve = perUnit * quantity * lot
  if (reserve > a.usdt) return null
  return { ...order, entry, reserve, elapsed: 0, sum: 0, id: a.next }
}

// A manual exit models immediate maturity. No time value or interest.
// A swap uses each observed tick after entry, never the chart's rolling window.
export function mark(p: Position, price: number) {
  const average = p.kind === "swap" && p.elapsed > 0
  const diff = average ? p.sum - p.entry * p.elapsed : price - p.entry
  const payoff =
    p.kind === "option"
      ? Math.max(0, p.put ? p.strike - price : price - p.strike) - p.premium
      : diff
  const raw = (payoff * p.quantity * p.lot * (p.buy ? 1 : -1)) / (average ? p.elapsed : 1)
  return Math.max(-p.reserve, Math.sign(raw) * Math.round(Math.abs(raw))) || 0
}

function settle(a: Paper, p: Position, reason: z.infer<typeof fill>["reason"]): Paper {
  const exit = lastTick(a.markets[p.product]!)
  const pnl = mark(p, exit)
  return {
    ...a,
    usdt: a.usdt + p.reserve + pnl,
    realized: a.realized + pnl,
    positions: a.positions.filter((o) => o.id !== p.id),
    history: [{ position: p, exit, pnl, reason }, ...a.history].slice(0, 50),
  }
}

export function paperReducer(a: Paper | null, action: Action): Paper | null {
  if (action.type === "reset") return null
  if (action.type === "fund") {
    const { amount, channel, agdRate, usdtRate } = action
    if (
      !cents.safeParse(amount).success ||
      !channels.includes(channel) ||
      !rate.safeParse(agdRate).success ||
      !rate.safeParse(usdtRate).success
    )
      return a
    const state: Paper = a ?? {
      cash: 0,
      agd: 0,
      usdt: 0,
      agdRate,
      usdtRate,
      next: 1,
      realized: 0,
      transfers: [],
      markets: {},
      positions: [],
      history: [],
    }
    if (state.cash + state.agd + amount > maxPrice) return a
    return {
      ...state,
      cash: state.cash + amount,
      transfers: [{ source: channel, amount }, ...state.transfers].slice(0, 20),
    }
  }
  if (!a) return null
  switch (action.type) {
    case "convert": {
      const agd = action.to === "AGD"
      const amount = agd ? a.cash : a.agd
      if (!amount) return a
      return {
        ...a,
        cash: agd ? 0 : a.cash,
        agd: agd ? a.agd + amount : 0,
        usdt: agd ? a.usdt : a.usdt + amount,
        transfers: [{ source: action.to, amount }, ...a.transfers].slice(0, 20),
      }
    }
    case "start": {
      if (!cents.safeParse(action.price).success || a.markets[action.product]) return a
      return {
        ...a,
        markets: { ...a.markets, [action.product]: { start: action.price, ticks: [action.price] } },
      }
    }
    case "open": {
      const p = prepare(a, action.ticket)
      return p
        ? { ...a, next: a.next + 1, usdt: a.usdt - p.reserve, positions: [p, ...a.positions] }
        : a
    }
    case "close": {
      const p = a.positions.find((o) => o.id === action.id)
      return p ? settle(a, p, "closed") : a
    }
    case "tick": {
      const markets = { ...a.markets }
      for (const key of Object.keys(action.moves) as Product[]) {
        const m = markets[key],
          move = action.moves[key]
        if (!m || !move || !Number.isInteger(move) || Math.abs(move) > 5) continue
        const price = lastTick(m)
        const next = price + move
        const value = next > maxPrice || next < 1 ? price - move : next
        markets[key] = { ...m, ticks: [...m.ticks.slice(-79), value] }
      }
      const positions = a.positions.map((p) => {
        if (markets[p.product] === a.markets[p.product]) return p
        const price = lastTick(markets[p.product]!)
        return {
          ...p,
          elapsed: p.kind === "spot" ? 0 : p.elapsed + 1,
          sum: p.kind === "swap" ? p.sum + price : 0,
        }
      })
      let state = { ...a, markets, positions }
      for (const p of positions) {
        if (p.kind === "spot" || markets[p.product] === a.markets[p.product]) continue
        if (mark(p, lastTick(markets[p.product]!)) <= -p.reserve && !(p.kind === "option" && p.buy))
          state = settle(state, p, "limit")
        else if (p.elapsed >= p.duration) state = settle(state, p, "expired")
      }
      return state
    }
  }
}
