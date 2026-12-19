import { z } from "zod"
import { ids, type Product } from "./products"
import type { Paper } from "./paper"
import archive from "../../data/salvador.json"

export type Observation = { day: string; cents: number; url: string; collectedAt?: string }
export type Place = {
  product: Product
  market: string
  grade: string
  unit: string
  source: string
  zone: string
  rows: Observation[]
  wholesale: boolean
}
export function salvador(product: Product): Place | null {
  const revisions = archive.filter((r) => r.product === product)
  const r = revisions.sort((a, b) => a.day.localeCompare(b.day)).at(-1)
  if (!r) return null
  const days = new Map(revisions.map((x) => [x.day, x]))
  const rows = Array.from(days.values())
    .filter((x) => x.unit === r.unit && x.grade === r.grade)
    .sort((a, b) => a.day.localeCompare(b.day))
  return {
    product,
    market: r.market,
    grade: r.grade,
    unit: r.unit,
    source: r.source,
    zone: "America/Bahia",
    wholesale: true,
    rows,
  }
}
export function marketDay(zone: string, now = new Date()) {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: zone }).format(now)
}
export function freshness(day: string | undefined, today: string) {
  if (
    !day ||
    day.length !== 10 ||
    day > today ||
    Date.parse(today) - Date.parse(day) >= 7 * 86400000
  )
    return 2
  return day === today ? 0 : 1
}
export function observed(place: Place, today: string) {
  const rows = place.rows.filter(
    (r) =>
      r.day.length === 10 && r.day <= today && Date.parse(today) - Date.parse(r.day) < 7 * 86400000,
  )
  return { rows, index: null, latest: rows.at(-1) }
}
export const placeKey = (p: Place) =>
  JSON.stringify([p.product, p.market, p.grade, p.unit, p.source])
const positive = z.int().positive()
export const forwardSchema = z.object({
  id: z.string(),
  key: z.string(),
  quantity: positive.max(100),
  buy: z.boolean(),
  start: z.iso.date(),
  due: z.iso.date(),
  entry: positive,
  reserve: positive,
  acceptedAt: z.string(),
  rate: z.number().positive(),
  state: z.enum(["open", "pending", "closed"]),
  exit: positive.optional(),
  pnl: z.int().optional(),
  source: z.string().optional(),
})
export type Forward = z.infer<typeof forwardSchema>
export function depth(book: Forward[], key: string) {
  const open = book.filter((p) => p.key === key && p.state !== "closed")
  const used = open.reduce((sum, p) => sum + p.quantity, 0)
  return { treasury: 40, available: 100 - used, used, total: 140 }
}
// Single synthetic dealer. Each 50 units of risk capacity adds 1% spread.
export function executable(cents: number, used: number, qty: number, buy: boolean) {
  if (!Number.isInteger(qty) || qty < 1 || qty + used > 100 || cents <= 0) return null
  const first = Math.min(qty, Math.max(0, 50 - used))
  const spread = (first + 2 * (qty - first)) / qty
  return Math.max(1, Math.round(cents * (1 + ((buy ? 1 : -1) * spread) / 100)))
}
export function request(
  a: Paper,
  p: Place,
  day: string,
  due: string,
  quantity: number,
  buy: boolean,
  id: string,
): Forward | null {
  const ref = p.rows.find((r) => r.day === day)
  if (!ref || !p.wholesale || due <= day || !z.iso.date().safeParse(due).success) return null
  const key = placeKey(p)
  const entry = executable(ref.cents, depth(a.forwards ?? [], key).used, quantity, buy)
  if (!entry) return null
  return {
    id,
    key,
    quantity,
    buy,
    start: day,
    due,
    entry,
    reserve: entry * quantity,
    acceptedAt: "",
    rate: a.usdtRate,
    state: "open",
  }
}
export function accept(a: Paper, p: Place, f: Forward, instant: string): Paper {
  const book = a.forwards ?? []
  const q = request(a, p, f.start, f.due, f.quantity, f.buy, f.id)
  if (
    !q ||
    book.some((x) => x.id === f.id) ||
    q.key !== f.key ||
    q.rate !== f.rate ||
    q.entry !== f.entry ||
    q.reserve !== f.reserve
  )
    return a
  return {
    ...a,
    forwards: [{ ...q, acceptedAt: instant }, ...book],
    usdt: Math.max(0, a.usdt - q.reserve),
    credits: (a.credits ?? 0) + Math.max(0, q.reserve - a.usdt),
  }
}
export function advance(a: Paper, p: Place, id: string): Paper {
  const book = a.forwards ?? []
  const f = book.find((x) => x.id === id && x.key === placeKey(p))
  if (!f || f.state === "closed") return a
  const ref = p.rows.find((r) => r.day === f.due)
  const pnl = ref ? Math.max(-f.reserve, (ref.cents - f.entry) * f.quantity * (f.buy ? 1 : -1)) : 0
  const next: Forward = ref
    ? { ...f, state: "closed", exit: ref.cents, pnl, source: ref.url }
    : { ...f, state: "pending" }
  return {
    ...a,
    usdt: a.usdt + (ref ? f.reserve + pnl : 0),
    realized: a.realized + pnl,
    forwards: book.map((x) => (x === f ? next : x)),
  }
}
export const reportSchema = z.object({
  product: z.enum(ids),
  market: z.string().trim().min(2).max(100),
  role: z.enum(["producer", "buyer", "seller"]),
  kind: z.enum(["sale", "purchase", "ask", "bid"]),
  grade: z.string().trim().min(1).max(80),
  unit: z.string().trim().min(1).max(80),
  quantity: z.number().positive().max(1e7),
  price: z.number().positive().max(1e7),
  day: z.iso.date(),
})
export type Report = z.infer<typeof reportSchema>
