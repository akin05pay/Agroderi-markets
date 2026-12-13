import { test } from "node:test"
import assert from "node:assert/strict"
import { randomUUID } from "node:crypto"
import { readFileSync } from "node:fs"
import { PGlite } from "@electric-sql/pglite"
import { PGLiteSocketServer } from "@electric-sql/pglite-socket"
import { GET as quotes } from "../src/app/api/v1/quotes/route"
import { GET as akin } from "../src/app/api/v1/akin/route"
import { GET, POST, PATCH } from "../src/app/api/admin/route"
import { db, demoSeries, readSeries } from "../src/lib/store"
import { connectionSettings, databaseUrl } from "../src/lib/database"
import { latest } from "../src/lib/market"

delete process.env.POSTGRES_URL
delete process.env.SUPABASE_CA_CERT
delete process.env.DATABASE_URL
delete process.env.ADMIN_TOKEN
const url = "http://localhost/api/admin"
const query = (q = "") => quotes(new Request("http://localhost/api/v1/quotes" + q))
test("demo explicit, filters applied, timestamps unknown, writes disabled", async () => {
  assert.equal((await GET(new Request(url))).status, 503)
  assert.equal((await query("?product=bad")).status, 400)
  assert.equal((await query("?from=2025-02-30")).status, 400)
  const res = await (await query("?product=tomate&market=CEASA-CE&from=2023-03-29")).json()
  assert.equal(res.demo, true)
  assert.equal((await (await query("?limit=2&offset=1")).json()).nextOffset, 3)
  assert.equal((await query("?limit=2000")).status, 400)
  assert.equal(res.data.length, 1)
  assert.equal(res.data[0].points.length, 1)
  assert.equal(res.data[0].points[0].observedAt, null)
  assert.equal((await (await akin()).json()).available, false)
})
test("Vercel bindings prefer the dedicated URL and enforce remote certificate validation", () => {
  const pooled = "postgres://user@pool.example.org:6543/postgres?pgbouncer=true&sslmode=require"
  const explicit = "postgres://user@db.example.org/postgres"
  try {
    process.env.POSTGRES_URL = pooled
    assert.equal(databaseUrl(), pooled)
    const settings = connectionSettings(pooled)
    assert.equal(settings.ssl?.rejectUnauthorized, true)
    assert.equal(new URL(settings.uri).searchParams.has("pgbouncer"), false)
    process.env.DATABASE_URL = explicit
    assert.equal(databaseUrl(), explicit)
    assert.throws(() => connectionSettings("invalid"), /Invalid PostgreSQL configuration/)
  } finally {
    delete process.env.POSTGRES_URL
    delete process.env.DATABASE_URL
  }
})

test("PostgreSQL lifecycle: auth, import, deduplication, moderation and distribution", async (t) => {
  const pg = await PGlite.create()
  await pg.exec(readFileSync("supabase/migrations/001_markets.sql", "utf8"))
  await pg.exec(readFileSync("supabase/migrations/002_runtime.sql", "utf8"))
  await pg.exec(readFileSync("supabase/migrations/003_agrolink.sql", "utf8"))
  const server = new PGLiteSocketServer({ db: pg, port: 0, host: "127.0.0.1" })
  await server.start()
  process.env.POSTGRES_URL =
    "postgres://agroderi_runtime@" + server.getServerConn() + "/postgres?pgbouncer=true"
  process.env.ADMIN_TOKEN = randomUUID()
  t.after(async () => {
    await db().end({ timeout: 1 })
    await server.stop()
    await pg.close()
  })
  const sql = db()
  // PGlite multiplexes all socket clients over the owner session.
  await sql`set role agroderi_runtime`
  const [role] = await sql`select current_user as name`
  assert.equal(role.name, "agroderi_runtime")
  await assert.rejects(sql`delete from agro.quotes`, { code: "42501" })
  await assert.rejects(sql`update agro.quotes set price=price`, { code: "42501" })
  await assert.rejects(sql`delete from agro.akin`, { code: "42501" })
  const request = (method = "GET", body?: unknown) =>
    new Request(url, {
      method,
      headers: { authorization: "Bearer " + process.env.ADMIN_TOKEN },
      body: JSON.stringify(body),
    })
  assert.equal((await GET(new Request(url))).status, 401)
  const [a] = demoSeries().filter((s) => s.product === "tomate")
  const fixture = {
    product: a.product,
    market: a.market,
    region: a.region,
    unit: a.unit,
    day: latest(a)[0],
    price: latest(a)[1],
    quality: "unknown",
    source: "Conab",
    url: a.url,
    observedAt: null,
  }
  assert.equal((await POST(request("POST", [{ ...fixture, price: 0 }]))).status, 400)
  assert.equal((await POST(request("POST", [{ ...fixture, status: "approved" }]))).status, 400)
  assert.equal(
    (await POST(request("POST", [{ ...fixture, url: "javascript:alert(1)" }]))).status,
    400,
  )
  const prior = a.points.at(-2)!
  const batch = [fixture, { ...fixture, day: prior[0], price: prior[1] }]
  assert.deepEqual(await (await POST(request("POST", batch))).json(), {
    inserted: 2,
    duplicates: 0,
  })
  assert.deepEqual(await (await POST(request("POST", batch))).json(), {
    inserted: 0,
    duplicates: 2,
  })
  assert.deepEqual((await (await query()).json()).data, [])
  const rows = await (await GET(request())).json()
  assert.equal(rows.length, 2)
  for (const r of rows) {
    const decision = { id: r.id, status: r.day === fixture.day ? "approved" : "rejected" }
    assert.equal((await PATCH(request("PATCH", decision))).status, 200)
    assert.equal((await PATCH(request("PATCH", decision))).status, 409)
  }
  assert.deepEqual(await (await GET(request())).json(), [])
  const attempt =
    await sql`update agro.quotes set status='approved',reviewed_at=now() where status='rejected' returning id`
  assert.equal(attempt.length, 0)
  const { data, demo } = await (await query("?product=tomate")).json()
  assert.equal(demo, false)
  assert.equal(data.length, 1)
  assert.equal((await readSeries({ focus: "tomate" }))[0].points.length, 1)
  assert.equal((await (await query("?market=CEASA-CE&to=2020-01-01")).json()).count, 0)
  assert.equal(data[0].points.length, 1)
  assert.equal(data[0].points[0].price, fixture.price)
  assert.ok(Date.parse(data[0].points[0].importedAt))
  assert.equal((await (await akin()).json()).available, false)

  // Only a test fixture. Reuse a known archive value to exercise the monthly wire format.
  const banana = demoSeries().find(
    (row) => row.product === "banana-prata" && row.frequency === "month",
  )!
  const monthly = {
    ...fixture,
    product: banana.product,
    source: "Agrolink",
    market: "Agrolink-CE",
    frequency: "month",
    day: latest(banana)[0],
    price: latest(banana)[1],
    cultivation: "unknown",
    url: "https://www.agrolink.com.br/cotacoes/historico/ce/banana-prata-kg",
  }
  for (const invalid of [
    { region: "SP" },
    { day: fixture.day },
    { frequency: "day" },
    { url: fixture.url },
    { unit: "un" },
  ]) {
    assert.equal((await POST(request("POST", [{ ...monthly, ...invalid }]))).status, 400)
  }
  assert.equal((await POST(request("POST", [monthly]))).status, 201)
  const q = "?product=banana-prata&from=" + monthly.day + "-15"
  assert.equal((await (await query(q)).json()).count, 0)
  const [pending] = await (await GET(request())).json()
  assert.equal(pending.day, monthly.day)
  assert.equal((await PATCH(request("PATCH", { id: pending.id, status: "approved" }))).status, 200)
  const [series] = (await (await query(q)).json()).data
  assert.equal(series.frequency, "month")
  assert.equal(series.points[0].period, monthly.day)
  assert.equal(series.points[0].observedAt, null)
  assert.equal(series.points[0].url, monthly.url)
})
