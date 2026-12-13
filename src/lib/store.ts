import postgres from "postgres"
import { databaseUrl, connectionSettings } from "./database"
import archive from "../../data/archive.json"
import type { IndexEntry, Series, Product } from "./market"
import type { Quote } from "./validation"

let connection: postgres.Sql | undefined
export function db() {
  if (connection) return connection
  const value = databaseUrl()
  if (!value) throw new Error("Missing PostgreSQL configuration")
  const { uri, ssl } = connectionSettings(value)
  return (connection = postgres(uri, {
    ssl,
    max: 2,
    prepare: false,
    idle_timeout: 15,
    connect_timeout: 8,
  }))
}
export const isDemo = () => !databaseUrl()
export function demoSeries() {
  return (archive as Omit<Series, "quality" | "cultivation">[]).map((s) => ({
    ...s,
    source: s.region === "CE" ? "Conab via thalisreboucas" : s.source,
    cultivation: "unknown" as const,
    quality: null,
  }))
}
type RecordRow = Quote & { importedAt: string }
export function groupRows(rows: RecordRow[]) {
  const grouped = new Map<string, Series>()
  for (const { day, price, observedAt, importedAt, url, ...meta } of rows) {
    const key = JSON.stringify(meta)
    if (!grouped.has(key)) grouped.set(key, { ...meta, url, points: [] })
    const s = grouped.get(key)!
    s.url = url
    s.points.push([day, price, observedAt, importedAt, url])
  }
  return [...grouped.values()]
}
type Selection = {
  product?: Product
  market?: string
  from?: string
  to?: string
  focus?: Product
  limit?: number
  offset?: number
}
export async function readSeries({
  product,
  market,
  from,
  to,
  focus,
  limit,
  offset = 0,
}: Selection = {}): Promise<Series[]> {
  if (isDemo()) {
    let cursor = 0
    return demoSeries()
      .filter((s) => (!product || s.product === product) && (!market || market === s.market))
      .map((s) => {
        const subset = focus && s.product !== focus ? s.points.slice(-30) : s.points
        const points = subset.filter(([d]) => {
          if ((from && d < from.slice(0, d.length)) || (to && d > to.slice(0, d.length)))
            return false
          const i = cursor++
          return i >= offset && (!limit || i < offset + limit)
        })
        return { ...s, points }
      })
      .filter((s) => s.points.length)
  }
  const sql = db()
  // The screener and watchlist only need the last 30 samples of non-focused series.
  const rows = await sql<RecordRow[]>`
 select product,market,region,unit,quality,cultivation,source,frequency,url,price::float8,
 case when frequency='month' then to_char(day,'YYYY-MM') else day::text end as day,
 to_char(observed_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS"Z"') as "observedAt",
 to_char(imported_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS"Z"') as "importedAt"
 from (
 select * ${focus ? sql`,row_number() over (partition by product,market,region,unit,quality,cultivation,source order by day desc) as position_in_series` : sql``}
 from agro.quotes where status='approved'
 ${product ? sql`and product=${product}` : sql``}
 ${market ? sql`and market=${market}` : sql``}
 ${from ? sql`and day >= case when frequency='month' then date_trunc('month', ${from}::date)::date else ${from}::date end` : sql``}
 ${to ? sql`and day<=${to}` : sql``}
 ) as published
 ${focus ? sql`where product=${focus} or position_in_series<=30` : sql``}
 order by product,frequency,market,region,unit,quality,cultivation,source,day
 limit ${limit ?? null} offset ${offset}`
  return groupRows(rows)
}
export async function readIndex(): Promise<IndexEntry[]> {
  return isDemo()
    ? []
    : await db()<
        IndexEntry[]
      >`select day::text,value::float8,methodology,url from agro.akin order by day`
}
