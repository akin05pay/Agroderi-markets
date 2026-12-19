import test from "node:test"
import assert from "node:assert/strict"
import { monthly, pilot, classes, minimum, type Evidence } from "../src/lib/akinPilot"
const cell = "test-cell"
function period(month: string, scale = 1): Evidence[] {
  return classes.flatMap((kind) =>
    Array.from({ length: minimum[kind] }, (_, i) => ({
      kind,
      month,
      cell,
      origin: kind + i,
      group: kind + i,
      reviewed: true,
      price: scale * { N: 100, O: 80, F: 60, D: 40 }[kind],
    })),
  )
}
test("same-method comparison across year boundary and strict missing-month suspension", () => {
  const now = period("2027-01", 2),
    prev = period("2026-12"),
    first = period("2026-11")
  assert.equal(pilot(now, cell, "2027-01").price, null)
  const initial = pilot([...now, ...prev], cell, "2027-01")
  assert.equal(initial.method, "initial")
  assert.equal(initial.previous, 66)
  assert.equal(initial.price, 132)
  const main = pilot([...first, ...prev, ...now], cell, "2027-01")
  assert.equal(main.method, "principal")
  assert.equal(main.previous, 91)
  assert.equal(main.change, 1)
  assert.equal(pilot([...first, ...now], cell, "2027-01").method, null)
})
test("one origin, one group and one class per seller", () => {
  const rows = period("2026-12")
  const f = rows.find((r) => r.kind === "F")!
  const result = monthly(
    [
      ...rows,
      f,
      { ...f, origin: "copy", price: 65 },
      { ...f, origin: "other", group: "x", reviewed: false },
      { ...f, origin: "third", group: "y", cell: "other" },
      { ...f, kind: "O", origin: "ask", group: "N0" },
    ],
    cell,
    f.month,
  )
  assert.equal(result.F.count, 2)
  assert.equal(result.F.price, 61.25)
  assert.equal(result.O.count, 3)
  assert.equal(monthly([...rows, { ...f, price: 50 }], cell, f.month).F.count, 1)
})
test("MAD and fallback hold extreme groups without filling gaps", () => {
  const rows = period("2026-12")
  rows.filter((x) => x.kind === "N").forEach((x, i) => (x.price = [97, 98, 100, 101, 250][i]))
  rows.find((x) => x.kind === "D")!.price = 200
  const r = monthly(rows, cell, "2026-12")
  assert.deepEqual(r.N, { count: 4, held: 1, price: 99 })
  assert.equal(r.D.held, 1)
  assert.equal(pilot([...period("2026-11"), ...rows], cell, "2026-12").price, null)
})
