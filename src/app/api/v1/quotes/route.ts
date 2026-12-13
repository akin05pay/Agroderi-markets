import { ids, type Product } from "@/lib/market"
import { readSeries, isDemo } from "@/lib/store"
import { z } from "zod"
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams
  const product = q.get("product") as Product | null
  const from = q.get("from") ?? undefined,
    to = q.get("to") ?? undefined
  const limit = Number(q.get("limit") ?? 500),
    offset = Number(q.get("offset") ?? 0)
  if (
    !Number.isSafeInteger(limit) ||
    limit < 1 ||
    limit > 1000 ||
    !Number.isSafeInteger(offset) ||
    offset < 0
  )
    return Response.json({ error: "invalid page" }, { status: 400 })
  if (
    (product !== null && !ids.includes(product)) ||
    [from, to].some((x) => x !== undefined && !z.iso.date().safeParse(x).success) ||
    (from && to && from > to)
  )
    return Response.json({ error: "invalid query" }, { status: 400 })
  const series = await readSeries({
    product: product ?? undefined,
    market: q.get("market") || undefined,
    from,
    to,
    limit,
    offset,
  })
  const data = series.map(({ points, ...s }) => ({
    ...s,
    points: points.map(([period, price, observedAt, importedAt, url]) => ({
      period,
      price,
      observedAt: observedAt ?? null,
      importedAt: importedAt ?? null,
      url: url ?? s.url,
    })),
  }))
  const count = data.reduce((n, s) => n + s.points.length, 0)
  return Response.json({
    demo: isDemo(),
    currency: "BRL",
    count,
    nextOffset: count === limit ? offset + limit : null,
    data,
  })
}
