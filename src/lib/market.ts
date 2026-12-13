export const languages = ["pt", "en", "es"] as const
export type Lang = (typeof languages)[number]
export const products = {
  tomate: ["Tomate", "Tomato", "Tomate", 1],
  batata: ["Batata", "Potato", "Patata", 1],
  cenoura: ["Cenoura", "Carrot", "Zanahoria", 1],
  "banana-prata": ["Banana prata", "Prata banana", "Banana prata", 0],
  abacate: ["Abacate", "Avocado", "Aguacate", 0],
  cebola: ["Cebola", "Onion", "Cebolla", 1],
  manga: ["Manga", "Mango", "Mango", 0],
  morango: ["Morango", "Strawberry", "Fresa", 0],
  "laranja-pera": ["Laranja pera", "Pera orange", "Naranja pera", 0],
  "uva-italia": ["Uva Itália", "Italia grape", "Uva Italia", 0],
  alface: ["Alface", "Lettuce", "Lechuga", 2],
  alho: ["Alho", "Garlic", "Ajo", 1],
  abacaxi: ["Abacaxi", "Pineapple", "Piña", 0],
  melancia: ["Melancia", "Watermelon", "Sandía", 0],
  pepino: ["Pepino", "Cucumber", "Pepino", 1],
  beterraba: ["Beterraba", "Beetroot", "Remolacha", 1],
} as const
export type Product = keyof typeof products
export const ids = Object.keys(products) as Product[]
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
      (s.source === "Agrolink") === (base.source === "Agrolink") &&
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
