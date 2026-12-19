// Standalone practice exchange. No external quotes, payments, wallet providers or order routes.
import { forwardSchema } from "./desk"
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
export const practiceKinds = [...instruments, "perp"] as const
const ticket = z.object({
  product,
  kind: z.enum(practiceKinds),
  leverage: z.union([z.literal(1), z.literal(2), z.literal(5)]).optional(),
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
  entry: z.int().positive(),
  funding: z.int().optional(),
  basis: z.int().optional(),
  reserve: z.int().positive(),
  elapsed: balance,
  sum: balance,
})
const fill = z.object({
  position,
  exit: balance,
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
    credits: balance.optional(),
    forwards: z.array(forwardSchema).optional(),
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
    a.positions.every(
      (p) =>
        a.markets[p.product] && p.id < a.next && (p.kind === "perp" || p.elapsed <= p.duration),
    ),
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
  | { type: "restart"; account: Paper }
  | { type: "market"; product: Product; market: Market }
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

export function demo(product: Product, saved: Paper | null = null): Paper {
  const a: Paper = saved ?? {
    cash: 0,
    agd: 0,
    usdt: 0,
    agdRate: 1.25,
    usdtRate: 5,
    next: 1,
    realized: 0,
    transfers: [],
    markets: {},
    positions: [],
    history: [],
  }
  const seed = a.credits === undefined && !a.usdt ? 5_000_000 : 0
  const start = 1000 + ids.indexOf(product) * 25
  const ticks = [start]
  for (let i = 0; i < 32; i++) ticks.push(ticks[i] + randomMove())
  return {
    ...a,
    credits: a.credits ?? seed,
    usdt: a.usdt + seed,
    markets: { ...a.markets, [product]: a.markets[product] ?? { start, ticks } },
  }
}

// Synthetic carry in basis points per 60 ticks. Dated contracts converge to spot.
export function carry(kind: Ticket["kind"], spot: number, duration: number) {
  const bp = { spot: 0, future: 60, forward: 40, swap: 20, option: 0, perp: 10 }[kind]
  return Math.round(((spot * bp) / 10000) * (kind === "perp" ? 1 : duration / 60))
}
export function quote(p: Position, spot: number) {
  if (p.kind === "option") return Math.max(0, p.put ? p.strike - spot : spot - p.strike)
  if (p.kind === "swap" && p.elapsed) return Math.round(p.sum / p.elapsed)
  return spot + Math.round((p.basis ?? 0) * (p.kind === "perp" ? 1 : 1 - p.elapsed / p.duration))
}

export function prepare(a: Paper, order: Ticket): Position | null {
  const m = a.markets[order.product]
  if (!m || !ticket.safeParse(order).success || a.positions.length >= 20) return null
  const spot = lastTick(m)
  const basis = a.credits === undefined ? 0 : carry(order.kind, spot, order.duration)
  const entry = spot + basis
  const { kind, buy, lot, quantity, put, strike, premium } = order
  if (
    (a.credits === undefined && kind === "spot" && !buy) ||
    (kind !== "future" && lot !== 1) ||
    quantity * lot > 1_000_000
  )
    return null
  const perUnit = kind !== "option" ? entry : buy ? premium : put ? strike : entry
  const reserve = Math.ceil(
    (perUnit * quantity * lot) / (kind === "option" && buy ? 1 : (order.leverage ?? 1)),
  )
  if (a.credits === undefined && reserve > a.usdt) return null
  return {
    ...order,
    leverage: kind === "option" && buy ? 1 : (order.leverage ?? 1),
    basis,
    funding: 0,
    entry,
    reserve,
    elapsed: 0,
    sum: 0,
    id: a.next,
  }
}

// A manual exit models immediate maturity. No time value or interest.
// A swap uses each observed tick after entry, never the chart's rolling window.
export function mark(p: Position, price: number) {
  const average = p.kind === "swap" && p.elapsed > 0
  const diff = average ? p.sum - p.entry * p.elapsed : quote(p, price) - p.entry
  const payoff =
    p.kind === "option"
      ? Math.max(0, p.put ? p.strike - price : price - p.strike) - p.premium
      : diff
  const raw =
    (payoff * p.quantity * p.lot * (p.buy ? 1 : -1)) / (average ? p.elapsed : 1) - (p.funding ?? 0)
  return Math.max(-p.reserve, Math.sign(raw) * Math.round(Math.abs(raw))) || 0
}

function settle(a: Paper, p: Position, reason: z.infer<typeof fill>["reason"]): Paper {
  const spot = lastTick(a.markets[p.product]!)
  const exit = quote(p, spot)
  const pnl = mark(p, spot)
  return {
    ...a,
    usdt: a.usdt + p.reserve + pnl,
    realized: a.realized + pnl,
    positions: a.positions.filter((o) => o.id !== p.id),
    history: [{ position: p, exit, pnl, reason }, ...a.history].slice(0, 50),
  }
}

export function paperReducer(a: Paper | null, action: Action): Paper | null {
  if (action.type === "restart") return action.account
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
    case "market":
      return a.markets[action.product]
        ? a
        : { ...a, markets: { ...a.markets, [action.product]: action.market } }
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
        ? {
            ...a,
            next: a.next + 1,
            ...(a.credits === undefined
              ? {}
              : { credits: a.credits + Math.max(0, p.reserve - a.usdt) }),
            usdt: Math.max(0, a.usdt - p.reserve),
            positions: [p, ...a.positions],
          }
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
          funding:
            (p.funding ?? 0) +
            (p.kind === "perp" && (p.elapsed + 1) % 30 === 0
              ? (p.buy ? 1 : -1) * Math.ceil((price * p.quantity) / 1000)
              : 0),
          elapsed: p.kind === "spot" ? 0 : p.elapsed + 1,
          sum: p.kind === "swap" ? p.sum + price : 0,
        }
      })
      let state = { ...a, markets, positions }
      for (const p of positions) {
        if (markets[p.product] === a.markets[p.product]) continue
        if (mark(p, lastTick(markets[p.product]!)) <= -p.reserve && !(p.kind === "option" && p.buy))
          state = settle(state, p, "limit")
        else if (p.kind !== "perp" && p.elapsed >= p.duration) state = settle(state, p, "expired")
      }
      return state
    }
  }
}
