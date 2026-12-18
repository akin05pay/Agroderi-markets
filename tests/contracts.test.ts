import { test } from "node:test"
import assert from "node:assert/strict"
import { simulateContract, type Terms } from "../src/lib/contracts"

const terms: Terms = {
  instrument: "forward",
  long: true,
  unit: "sc60",
  quantity: "10",
  lotSize: "3",
  price: "100",
  final: "85",
  option: "put",
  premium: "4",
  currency: "BRL",
  usdBrl: "",
  usdtBrl: 5,
}
const run = (changes: Partial<Terms> = {}) => simulateContract({ ...terms, ...changes })

test("spot gross value is distinct from a signed forward or fixed-floating adjustment", () => {
  for (const long of [true, false]) {
    const spot = run({ instrument: "spot", long, final: "" })
    assert.deepEqual(spot?.quote, { brl: 100, usdt: 20 })
    assert.deepEqual(spot?.result, { brl: 1000, usdt: 200 })
    for (const instrument of ["forward", "swap"] as const) {
      const result = run({ instrument, long })
      assert.deepEqual(result?.result, long ? { brl: -150, usdt: -30 } : { brl: 150, usdt: 30 })
      assert.equal(result?.notional.brl, 1000)
      assert.equal(run({ instrument, long, final: "100" })?.result.brl, 0)
    }
  }
})
test("European options net the premium once for both the holder and writer", () => {
  for (const option of ["call", "put"] as const) {
    for (const long of [true, false]) {
      const sign = long ? 1 : -1
      const itm = run({
        instrument: "option",
        option,
        long,
        final: option === "call" ? "115" : "85",
      })
      assert.equal(itm?.totalPremium.brl, 40)
      assert.equal(itm?.exerciseValue.brl, 150)
      assert.equal(itm?.result.brl, sign * 110)
      assert.equal(
        run({ instrument: "option", option, long, final: "100" })?.result.brl,
        sign * -40,
      )
    }
  }
  assert.equal(run({ instrument: "option", final: "0" })?.result.brl, 960)
  assert.equal(run({ instrument: "option", premium: "" }), null)
})
test("futures use the lot multiplier once and enforce whole contracts", () => {
  const input = { instrument: "future" } as const
  assert.equal(run(input)?.volume, 30)
  assert.deepEqual(run(input)?.result, { brl: -450, usdt: -90 })
  assert.equal(run({ ...input, long: false })?.result.brl, 450)
  assert.equal(run({ ...input, quantity: "2.5" }), null)
  assert.equal(run({ ...input, lotSize: "2.5" }), null)
  assert.equal(run({ ...input, unit: "kg", lotSize: "2.5" })?.volume, 25)
  assert.equal(run({ ...input, quantity: "9999999999", lotSize: "9999999999" }), null)
})
test("dollar prices need an independent USD rate, even with USDT available", () => {
  assert.equal(run({ currency: "USD" }), null)
  const usd = run({ currency: "USD", usdBrl: "5,25" })
  assert.deepEqual(usd?.quote, { brl: 525, usdt: 105 })
  assert.deepEqual(usd?.result, { brl: -787.5, usdt: -157.5 })
  assert.deepEqual(run({ currency: "USDT" })?.result, { brl: -750, usdt: -150 })
  for (const usdtBrl of [0, NaN, Infinity, -1, null]) assert.equal(run({ usdtBrl }), null)
  assert.equal(run({ final: "" }), null)
  assert.equal(run({ price: "0" }), null)
  assert.equal(
    run({ unit: "kg", quantity: "1,001", price: "4,0002", final: "4,0001" })?.result.usdt,
    -0.00002,
  )
  assert.equal(run({ unit: "kg", quantity: "0,5", price: "4,01", final: "4" })?.result.brl, -0.01)
})
