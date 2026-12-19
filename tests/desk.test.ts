import test from "node:test"
import assert from "node:assert/strict"
import { demo, restorePaper } from "../src/lib/paper"
import {
  marketDay,
  salvador,
  accept,
  request,
  advance,
  depth,
  placeKey,
  observed,
  freshness,
  reportSchema,
  executable,
} from "../src/lib/desk"
import { GET } from "../src/app/api/v1/akin/route"
import { readFileSync } from "node:fs"
import { PGlite } from "@electric-sql/pglite"
const p = salvador("tomate")!,
  last = p.rows.at(-1)!,
  start = p.rows.at(-2)!
test("local day and publication status do not depend on collection", () => {
  assert.equal(marketDay(p.zone, new Date("2026-12-19T01:00Z")), "2026-12-18")
  assert.equal(freshness("2026-12-18", "2026-12-18"), 0)
  assert.equal(freshness("2026-12-18", "2026-12-19"), 1)
  assert.equal(freshness("2023-03-29", "2026-12-19"), 2)
  assert.equal(freshness("2026-12-20", "2026-12-19"), 2)
})
test("RFQ replay, shared capacity, cash and settlement reconcile without changing physical or AKIN", async () => {
  const before = JSON.stringify(p)
  const a = demo("tomate")
  const q = request(a, p, start.day, last.day, 60, true, "one")!
  const b = accept(a, p, q, "now")
  assert.equal(accept(b, p, q, "now"), b)
  assert.equal(b.usdt + q.reserve, a.usdt)
  assert.equal(request(b, p, start.day, last.day, 41, false, "two"), null)
  assert.equal(executable(10000, 0, 100, true), 10150)
  const d = depth(b.forwards!, placeKey(p))
  assert.equal(d.treasury + d.available + d.used, d.total)
  assert.equal(d.used, 60)
  const c = advance(restorePaper(JSON.stringify(b))!, p, "one")
  assert.equal(c.realized, (last.cents - q.entry) * 60)
  assert.equal(c.usdt, a.usdt + c.realized)
  assert.equal(advance(c, p, "one"), c)
  assert.equal(depth(c.forwards!, placeKey(p)).available, 100)
  assert.equal(JSON.stringify(p), before)
  assert.equal(observed(p, last.day).index, null)
  const report = reportSchema.parse({
    product: "tomate",
    market: p.market,
    unit: p.unit,
    role: "buyer",
    kind: "bid",
    price: 9999,
    quantity: 1,
    grade: "extra",
    day: last.day,
  })
  assert.notEqual(observed(p, last.day).latest?.cents, report.price * 100)
  assert.equal((await (await GET()).json()).available, false)
})
test("no substitution on missing settlement date", () => {
  const a = demo("tomate")
  const q = request(a, p, last.day, "2099-01-01", 1, false, "pending")!
  const b = accept(a, p, q, "now")
  const c = advance(b, p, q.id)
  assert.equal(c.forwards![0].state, "pending")
  assert.equal(c.usdt, b.usdt)
  assert.equal(c.realized, 0)
})
test("reports stay private, deduplicated and audited in PostgreSQL", async () => {
  const pg = await PGlite.create()
  try {
    await pg.exec(readFileSync("supabase/migrations/005_reports.sql", "utf8"))
    const insert =
      "insert into agro.reports(participant,payload) values('50000000-0000-4000-8000-000000000000','{}') on conflict do nothing returning id"
    await pg.query(insert)
    assert.equal((await pg.query(insert)).rows.length, 0)
    await pg.query("update agro.reports set status='rejected'")
    assert.equal((await pg.query("select * from agro.report_reviews")).rows.length, 1)
  } finally {
    await pg.close()
  }
})

test("sell RFQ and corrected release use exact series, restore without a second settlement", () => {
  const a = demo("tomate")
  const q = request(a, p, start.day, last.day, 4, false, "short")!
  const b = accept(a, p, q, new Date().toISOString())
  assert.equal(advance(b, salvador("ovos")!, q.id), b)
  const pending = advance(b, { ...p, rows: [start] }, q.id)
  assert.equal(pending.forwards![0].state, "pending")
  const c = advance(pending, p, q.id)
  assert.equal(c.realized, Math.max(-q.reserve, 4 * (q.entry - last.cents)))
  const saved = restorePaper(JSON.stringify(c))!
  assert.equal(advance(saved, p, q.id), saved)
})
