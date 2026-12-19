import postgres from "postgres"
import { cookies } from "next/headers"
import { z } from "zod"
import { connectionSettings } from "@/lib/database"
import { marketDay, reportSchema } from "@/lib/desk"

let connection: ReturnType<typeof postgres> | undefined
function backend() {
  const url = process.env.ORACLE_DATABASE_URL
  if (!url || process.env.VERCEL_ENV === "production") return null
  const { uri, ssl } = connectionSettings(url)
  return (connection ??= postgres(uri, { ssl, max: 2, prepare: false, connect_timeout: 5 }))
}
const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } })
const cookie = "agro-report"
export async function GET() {
  const sql = backend()
  if (!sql) return json({ local: true })
  const id = z.uuid().safeParse((await cookies()).get(cookie)?.value).data
  return json({
    rows: id
      ? await sql`select payload,status from agro.reports where participant=${id} order by created_at desc limit 100`
      : [],
  })
}
export async function POST(req: Request) {
  const sql = backend()
  if (!sql) return json({ local: true }, 503)
  if (
    req.headers.get("origin") !== new URL(req.url).origin ||
    !req.headers.get("content-type")?.startsWith("application/json")
  )
    return json({}, 403)
  const r = reportSchema.safeParse(await req.json().catch(() => null))
  if (!r.success || r.data.day > marketDay("America/Bahia")) return json({}, 400)
  const jar = await cookies()
  const id = z.uuid().safeParse(jar.get(cookie)?.value).data ?? crypto.randomUUID()
  const status = await sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(hashtext(${id}))`
    const [recent] =
      await tx`select count(*)::int n from agro.reports where participant=${id} and created_at>now()-interval '1 hour'`
    if (recent.n >= 10) return 429
    const result =
      await tx`insert into agro.reports(participant,payload) values(${id},${tx.json(r.data)}) on conflict do nothing returning id`
    return result.length ? 201 : 409
  })
  jar.set(cookie, id, {
    httpOnly: true,
    secure: true,
    sameSite: "strict",
    path: "/api/v1/reports",
    maxAge: 2592000,
  })
  return json({ status }, status)
}
