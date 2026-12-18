import { test } from "node:test"
import assert from "node:assert/strict"
import {
  channels,
  mark,
  paperReducer as act,
  prepare,
  randomMove,
  restorePaper,
  type Paper,
  type Ticket,
} from "../src/lib/paper"

const funding = {
  type: "fund",
  channel: "Pix",
  amount: 100000,
  agdRate: 1.25,
  usdtRate: 5,
} as const
const base: Ticket = {
  product: "soja",
  kind: "forward",
  buy: true,
  quantity: 3,
  lot: 1,
  put: true,
  strike: 1000,
  premium: 3,
  duration: 30,
}
function ready() {
  const a = act(null, funding)!
  const b = act(a, { type: "convert", to: "AGD" })
  const c = act(b, { type: "convert", to: "USDT" })
  return act(c, { type: "start", product: "soja", price: 1000 })!
}
function open(a: Paper, params: Partial<Ticket> = {}) {
  return act(a, { type: "open", ticket: { ...base, ...params } })!
}
const move = (a: Paper, n: number) => act(a, { type: "tick", moves: { soja: n } })!
const close = (a: Paper, id = 1) => act(a, { type: "close", id })!

test("every simulated channel needs BRL, then AGD, then USDT, with fixed session rates", () => {
  for (const channel of channels) {
    const a = act(null, { ...funding, channel })!
    assert.equal(a.cash, 100000)
    assert.equal(a.transfers[0].source, channel)
    assert.equal(act(a, { type: "convert", to: "USDT" }), a)
    const b = act(a, { type: "convert", to: "AGD" })!
    assert.equal(b.agd / 100 / b.agdRate, 800)
    assert.equal(b.cash, 0)
    assert.equal(b.usdt, 0)
    assert.equal(act(b, { type: "convert", to: "AGD" }), b)
    const c = act(b, { type: "convert", to: "USDT" })!
    assert.equal(c.usdt / 100 / c.usdtRate, 200)
    assert.equal(c.agd, 0)
    const d = act(c, { ...funding, usdtRate: 8 })!
    assert.equal(d.usdtRate, 5)
    assert.equal(d.usdt, 100000)
    assert.equal(act(d, { type: "reset" }), null)
  }
  for (const amount of [0, Infinity, -1, 1.1, 100000001])
    assert.equal(act(null, { ...funding, amount }), null)
  assert.equal(act(null, { ...funding, agdRate: 0 }), null)
})
test("discrete random walk changes by 1–5 cents, stays positive and keeps only 80 ticks", () => {
  assert.deepEqual(
    Array.from({ length: 10 }, (_, i) => randomMove(() => i / 10)),
    [-5, -4, -3, -2, -1, 1, 2, 3, 4, 5],
  )
  let a = ready()
  for (let i = 0; i < 201; i++) a = move(a, -5)
  assert.equal(a.markets.soja!.ticks.length, 80)
  assert.ok(a.markets.soja!.ticks.every((x) => x > 0))
  assert.equal(move(a, 6).markets.soja, a.markets.soja)
  assert.equal(act(a, { type: "start", product: "soja", price: 999 }), a)
})
test("spot sales require a held lot and a close credits proceeds once", () => {
  const a = ready()
  assert.equal(open(a, { kind: "spot", buy: false }), a)
  for (const quantity of [0, -1, 0.2, 101, Infinity]) assert.equal(open(a, { quantity }), a)
  const b = open(a, { kind: "spot" })
  assert.equal(b.usdt, 97000)
  const c = close(move(b, 4))
  assert.equal(c.usdt, 100012)
  assert.equal(c.realized, 12)
  assert.equal(c.history[0].reason, "closed")
  assert.equal(close(c), c)
})
test("opposite directions, multiplier, running swap average and premium are accounted for", () => {
  for (const buy of [true, false]) {
    const sign = buy ? 1 : -1
    assert.equal(close(move(open(ready(), { buy }), 4)).realized, 12 * sign)
    assert.equal(close(move(open(ready(), { kind: "future", lot: 5, buy }), 4)).realized, 60 * sign)
    const swap = move(move(open(ready(), { kind: "swap", buy }), 2), 4)
    assert.equal(close(swap).realized, 12 * sign)
    for (const put of [true, false]) {
      const a = open(ready(), { kind: "option", buy, put })
      assert.equal(a.positions[0].reserve, buy ? 9 : 3000)
      assert.equal(close(move(a, put ? -5 : 5)).realized, 6 * sign)
      assert.equal(close(move(a, put ? 5 : -5)).realized, -9 * sign)
    }
  }
})
test("all due positions expire once, a second commodity stays independent and balances reconcile", () => {
  let a = act(ready(), { type: "start", product: "milho", price: 500 })!
  a = open(open(open(a, { kind: "future", lot: 2 }), { buy: false }), { product: "milho" })
  for (let i = 0; i < 30; i++) a = move(a, 1)
  assert.equal(a.history.length, 2)
  assert.ok(a.history.every((p) => p.reason === "expired"))
  assert.equal(a.positions.length, 1)
  assert.equal(a.positions[0].elapsed, 0)
  assert.equal(a.realized, 90)
  assert.equal(a.usdt + a.positions[0].reserve, 100090)
  assert.deepEqual(restorePaper(JSON.stringify(a)), a)
  assert.equal(restorePaper("{"), null)
  assert.equal(restorePaper(JSON.stringify({ ...a, usdt: -1 })), null)
  assert.equal(restorePaper(JSON.stringify({ ...a, markets: {} })), null)
})
test("losses stop at virtual collateral even on a gap", () => {
  const a = act(ready(), { type: "start", product: "milho", price: 2 })!
  const b = open(a, { product: "milho", buy: false })
  assert.equal(mark(b.positions[0], 7), -6)
  const c = act(b, { type: "tick", moves: { milho: 5 } })!
  assert.equal(c.history[0].reason, "limit")
  assert.equal(c.usdt, 99994)
  assert.equal(c.positions.length, 0)
  assert.equal(prepare(c, { ...base, kind: "future", lot: 9999 }), null)
})

import { demo, practiceKinds, quote } from "../src/lib/paper"
import { ids } from "../src/lib/products"
test("automatic margin is capital, never profit, for the entire catalogue", () => {
  assert.equal(ids.length, 92)
  for (const product of ids) {
    const a = { ...demo(product), usdt: 0 }
    for (const kind of practiceKinds)
      for (const buy of [true, false])
        for (const leverage of [1, 2, 5] as const) {
          const b = open(a, { product, kind, buy, leverage })
          const p = b.positions[0]
          assert.equal(b.credits! - a.credits!, p.reserve)
          assert.equal(b.realized, 0)
          const c = close(b)
          assert.equal(c.usdt, p.reserve + c.realized)
          if (kind !== "option") assert.equal(c.realized, 0)
        }
  }
})
test("perpetual funding offsets between sides, survives restore and has no expiry", () => {
  let a = demo("soja")
  a = open(open(a, { kind: "perp", leverage: 5 }), { kind: "perp", buy: false })
  for (let i = 0; i < 60; i++) a = move(a, 1)
  const [short, long] = restorePaper(JSON.stringify(a))!.positions
  assert.ok(long.funding! > 0)
  assert.equal(short.funding, -long.funding!)
  assert.equal(mark(long, long.entry) + mark(short, long.entry), 0)
  assert.equal(quote(long, 1000), 1000 + long.basis!)
})
