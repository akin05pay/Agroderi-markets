import { ids, type Product } from "@/lib/products"
import rows from "../../../../../data/regional.json"

export async function GET(req: Request) {
  const product = new URL(req.url).searchParams.get("product")
  if (!product || !ids.includes(product as Product))
    return Response.json({ error: "invalid product" }, { status: 400 })
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo" }).format(
    new Date(),
  )
  return Response.json(
    {
      status: "pending",
      product,
      rows: rows.filter((r) => r.product === product).map((r) => ({ ...r, stale: r.day < today })),
    },
    { headers: { "Cache-Control": "no-store" } },
  )
}
