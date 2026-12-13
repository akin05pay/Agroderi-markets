import { timingSafeEqual, createHash } from "node:crypto"
import { db, isDemo } from "@/lib/store"
import { batch, decision } from "@/lib/validation"
const digest = (s: string) => createHash("sha256").update(s).digest()
function guard(req: Request) {
  const token = process.env.ADMIN_TOKEN
  if (!token || token.length < 32 || isDemo())
    return Response.json({ error: "unconfigured" }, { status: 503 })
  if (!timingSafeEqual(digest(req.headers.get("authorization") || ""), digest("Bearer " + token)))
    return Response.json({ error: "unauthorized" }, { status: 401 })
}
export async function GET(req: Request) {
  const denied = guard(req)
  if (denied) return denied
  const rows =
    await db()`select id,product,market,region,frequency,case when frequency='month' then to_char(day,'YYYY-MM') else day::text end as day,price::float8,unit,quality,cultivation,source,url,imported_at,observed_at from agro.quotes where status='pending' order by imported_at,id limit 100`
  return Response.json(rows, { headers: { "Cache-Control": "no-store" } })
}
export async function POST(req: Request) {
  const denied = guard(req)
  if (denied) return denied
  const parsed = batch.safeParse(await req.json().catch(() => null))
  if (!parsed.success)
    return Response.json(
      { error: "invalid batch", issues: parsed.error.issues.slice(0, 5) },
      { status: 400 },
    )
  const rows = parsed.data.map(({ observedAt, ...rest }) => ({
    ...rest,
    day: rest.frequency === "month" ? rest.day + "-01" : rest.day,
    observed_at: observedAt,
  }))
  const sql = db()
  const result = await sql`insert into agro.quotes ${sql(rows)} on conflict do nothing returning id`
  return Response.json(
    { inserted: result.length, duplicates: rows.length - result.length },
    { status: 201 },
  )
}
export async function PATCH(req: Request) {
  const denied = guard(req)
  if (denied) return denied
  const parsed = decision.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return Response.json({ error: "invalid decision" }, { status: 400 })
  const { id, status } = parsed.data
  const rows =
    await db()`update agro.quotes set status=${status},reviewed_at=now() where id=${id} and status='pending' returning id`
  return rows.length
    ? Response.json({ id, status })
    : Response.json({ error: "not pending" }, { status: 409 })
}
