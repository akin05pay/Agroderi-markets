import assert from "node:assert/strict"
import { test } from "node:test"
import { lotEstimate } from "../src/lib/barter"
import { weeklyCandles, type Point } from "../src/lib/market"

test("weekly candles respect UTC weeks across years and skip sparse weeks", () => {
  const points: Point[] = [
    ["2024-12-29", 12],
    ["2024-12-30", 8],
    ["2024-12-31", 10],
    ["2025-01-03", 3],
    ["2025-01-05", 6],
    ["2025-01-06", 15],
    ["2025-01-08", 15],
    ["2025-01-21", 22],
  ]
  assert.deepEqual(weeklyCandles(points), [
    { first: "2024-12-30", last: "2025-01-05", count: 4, open: 8, high: 10, low: 3, close: 6 },
    { first: "2025-01-06", last: "2025-01-08", count: 2, open: 15, high: 15, low: 15, close: 15 },
  ])
  assert.deepEqual(weeklyCandles(points.slice(3, 5)), [
    { first: "2025-01-03", last: "2025-01-05", count: 2, open: 3, high: 6, low: 3, close: 6 },
  ])
  assert.deepEqual(
    weeklyCandles([
      ["2025-01", 9],
      ["2025-02", 10],
    ]),
    [],
  )
  assert.deepEqual(weeklyCandles([points[1], points[1]]), [])
  assert.deepEqual(weeklyCandles([]), [])
})

test("a local lot uses cents, rejects fractional packages and never infers a price", () => {
  assert.deepEqual(lotEstimate("0,5", "2.01", "kg"), { volume: 0.5, amount: 2.01, total: 1.01 })
  assert.equal(lotEstimate("2", "1,10", "sc60")?.total, 2.2)
  assert.equal(lotEstimate("3.5", "2", "cx22"), null)
  assert.equal(lotEstimate("100", "", "kg"), null)
  assert.equal(lotEstimate("1", "0", "l"), null)
  assert.equal(lotEstimate("1", "2.999", "l"), null)
  assert.equal(lotEstimate("0.001", "0.02", "kg"), null)
  assert.equal(lotEstimate("9999999999", "9999999999", "t"), null)
})
