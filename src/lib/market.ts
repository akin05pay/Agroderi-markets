import { products, type Product } from "./products"
export const languages = ["pt", "en", "es"] as const
export type Lang = (typeof languages)[number]
export { products, ids, type Product } from "./products"
export type Point = [
  date: string,
  price: number,
  observedAt?: string | null,
  importedAt?: string,
  url?: string,
]
export type Series = {
  product: Product
  market: string
  region: string
  unit: string
  cultivation: "organic" | "conventional" | "unknown"
  quality: string | null
  source: string
  url: string
  frequency: "day" | "month"
  points: Point[]
}
export type IndexEntry = { day: string; value: number; methodology: string; url: string }
export const nameOf = (id: Product, l: Lang) => String(products[id][languages.indexOf(l)])
export const latest = (s: Series) => s.points[s.points.length - 1]
export function change(points: Point[]) {
  const last = points.at(-1)?.[1],
    prev = points.at(-2)?.[1]
  if (!prev || last === undefined) return null
  return { diff: last - prev, percent: ((last - prev) / prev) * 100 }
}
export function windowed(points: Point[], months: number) {
  if (!months || !points.length) return points
  const d = new Date(points.at(-1)![0])
  const day = d.getUTCDate()
  d.setUTCDate(1)
  d.setUTCMonth(d.getUTCMonth() - months)
  const end = new Date(d)
  end.setUTCMonth(end.getUTCMonth() + 1, 0)
  d.setUTCDate(Math.min(day, end.getUTCDate()))
  const start = d.toISOString().slice(0, points[0][0].length)
  return points.filter(([date]) => date > start)
}
export const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length
export function stats(points: Point[]) {
  const values = points.map((p) => p[1])
  const avg = mean(values)
  return {
    avg,
    low: Math.min(...values),
    high: Math.max(...values),
    deviation: Math.sqrt(mean(values.map((v) => (v - avg) ** 2))),
  }
}
export function moving(points: Point[], length: number): Point[] {
  return points
    .slice(length - 1)
    .map(([day], i) => [day, mean(points.slice(i, i + length).map((p) => p[1]))])
}
export function monthly(s: Series) {
  const buckets = new Map<string, number[]>()
  for (const [date, v] of s.points) {
    const key = date.slice(0, 7)
    if (!buckets.has(key)) buckets.set(key, [])
    buckets.get(key)!.push(v)
  }
  return new Map([...buckets].map(([m, v]) => [m, mean(v)]))
}
export function monthlySources(s: Series, month: string) {
  const urls = new Set<string>()
  for (const [day, , , , url] of s.points) {
    if (day.slice(0, 7) === month) urls.add(url ?? s.url)
  }
  return [...urls]
}

export function seasonal(s: Series) {
  const buckets = Array.from({ length: 12 }, () => [] as number[])
  for (const [m, value] of monthly(s)) buckets[Number(m.slice(5)) - 1].push(value)
  return buckets.map((v) => (v.length ? mean(v) : null))
}
export function comparison(series: Series[], base: Series) {
  const candidates = series.filter(
    (s) =>
      s.product === base.product &&
      s.unit === base.unit &&
      s.quality === base.quality &&
      s.cultivation === base.cultivation,
  )
  const grouped = candidates.map((s) => ({ s, months: monthly(s) }))
  const ref = grouped.find((x) => x.s === base)!
  const months = [...ref.months.keys()]
    .reverse()
    .filter((m) => grouped.some((x) => x.s.market !== base.market && x.months.has(m)))
  return { months, grouped }
}

// Each input series is ordered oldest first. Use UTC Monday boundaries across years.
// Keep the actual first and last dates, even if the selected window cuts a week short.
export type WeeklyCandle = {
  first: string
  last: string
  count: number
  open: number
  high: number
  low: number
  close: number
}

export function weeklyCandles(points: Point[]) {
  const weeks: WeeklyCandle[] = []
  let previous = ""
  for (const [day, value] of points) {
    const last = weeks.at(-1)
    if (day.length !== 10 || (last && day <= last.last)) return []
    const date = new Date(day)
    date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7))
    const key = date.toISOString().slice(0, 10)
    if (!last || key !== previous) {
      weeks.push({
        first: day,
        last: day,
        count: 1,
        open: value,
        high: value,
        low: value,
        close: value,
      })
      previous = key
    } else {
      last.last = day
      last.count++
      last.high = Math.max(last.high, value)
      last.low = Math.min(last.low, value)
      last.close = value
    }
  }
  return weeks.filter((week) => week.count >= 2)
}
