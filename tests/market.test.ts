import assert from "node:assert/strict"
import { test } from "node:test"
import { demoSeries } from "../src/lib/store"
import {
  change,
  comparison,
  ids,
  monthly,
  monthlySources,
  moving,
  seasonal,
  stats,
  windowed,
  type Point,
} from "../src/lib/market"
import { quote } from "../src/lib/validation"

const archive = demoSeries()
test("every archive series has provenance, ordered unique dates and positive finite values", () => {
  const covered = new Set(archive.map((s) => s.product))
  assert.equal(covered.size, 47)
  assert.equal(
    archive.reduce((n, s) => n + s.points.length, 0),
    31483,
  )
  assert.ok(archive.every((s) => ids.includes(s.product)))
  assert.equal(covered.has("soja"), false)
  for (const id of ["ovos", "mandioca", "milho-verde", "banana-nanica"] as const)
    assert.ok(covered.has(id))
  for (const s of archive) {
    assert.ok(s.source && s.region && s.unit && s.url.startsWith("https://"))
    assert.equal(s.quality, null)
    assert.ok(s.points.length > 0)
    s.points.forEach(([date, v], i) => {
      assert.ok(Number.isFinite(v) && v > 0)
      assert.ok(!i || date > s.points[i - 1][0])
      assert.equal(date.length, s.frequency === "month" ? 7 : 10)
    })
  }
})
test("statistics and windows use actual points; seasonal means weight each month equally", () => {
  const points: Point[] = [
    ["2020-02-29", 1],
    ["2020-03-01", 3],
    ["2020-03-31", 5],
    ["2021-03-31", 8],
  ]
  assert.equal(windowed(points, 12).length, 1)
  assert.equal(windowed(points.slice(0, 3), 1).length, 2)
  assert.deepEqual(
    moving(points, 2).map((x) => x[1]),
    [2, 4, 6.5],
  )
  assert.deepEqual(stats(points.slice(0, 2)), { avg: 2, low: 1, high: 3, deviation: 1 })
  assert.equal(change(points.slice(0, 1)), null)
  assert.equal(change(points)?.percent, 60)
  const s = { ...archive[0], points }
  assert.equal(monthly(s).get("2020-03"), 4)
  assert.deepEqual(seasonal(s).slice(0, 3), [null, 1, 6])
})
test("only comparable units, grades and overlapping months", () => {
  const [ce, rj] = archive.filter((s) => s.product === "tomate")
  assert.equal(comparison(archive, ce).months[0], "2021-12")
  for (const bad of [
    { unit: "dz" },
    { cultivation: "organic" as const },
    { quality: "A" },
    { market: ce.market },
    { product: "alho" as const },
    { points: [["2019-01", 1]] as Point[] },
  ]) {
    assert.equal(comparison([ce, { ...rj, ...bad }], ce).months.length, 0)
  }
})
test("observation times must be zoned, consistent with the day and not in the future", () => {
  const s = archive[0]
  const row = {
    product: s.product,
    market: s.market,
    region: s.region,
    unit: s.unit,
    source: "Conab",
    url: s.url,
    quality: "unknown",
    day: s.points[0][0],
    price: s.points[0][1],
  }
  const check = (observedAt: string) => quote.safeParse({ ...row, observedAt }).success
  assert.ok(check(row.day + "T08:00:00-03:00"))
  assert.ok(!check(row.day + "T08:00:00"))
  assert.ok(!check("2024-01-01T08:00:00Z"))
})

test("comparisons link only distinct bulletins from the selected month", () => {
  const s = archive.find((row) => row.frequency === "day")!
  const points = s.points.map(([day, price], i): Point => [
    day,
    price,
    null,
    undefined,
    "https://example.org/" + day.slice(0, 7) + "/" + (i % 2),
  ])
  const month = points[0][0].slice(0, 7)
  const series = { ...s, points, url: points.at(-1)![4]! }
  assert.deepEqual(monthlySources(series, month), [points[0][4], points[1][4]])
  assert.deepEqual(monthlySources(s, month), [s.url])
})
