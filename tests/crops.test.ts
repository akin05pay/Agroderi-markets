import test from "node:test"
import assert from "node:assert/strict"
import { GET as catalog } from "../src/app/api/v1/products/route"
import { GET as usdt } from "../src/app/api/v1/usdt/route"
import { categories, ids, products, units } from "../src/lib/products"
import { locale } from "../src/lib/locale"
import { languages, nameOf } from "../src/lib/market"
import { photoIds } from "../src/components/Basics"
import { balances, barter, readAmount } from "../src/lib/barter"
import { currentRate, parseRate } from "../src/lib/usdt-source"
import { feeds, rateLifetime, validRate } from "../src/lib/usdt"

test("each catalog entry has three names, a category and a resolvable visual", async () => {
  const api = await catalog().json()
  assert.equal(api.count, 92)
  assert.deepEqual(
    api.products.map((p: { id: string }) => p.id),
    ids,
  )
  assert.equal(categories.length, 9)
  assert.equal(new Set(photoIds).size, 16)
  assert.ok(photoIds.every((id) => ids.includes(id)))
  assert.equal(photoIds[3], "banana-prata")
  for (const id of ids) {
    assert.match(id, /^[a-z0-9]+(-[a-z0-9]+)*$/)
    for (const lang of languages) {
      assert.ok(nameOf(id, lang).length > 1)
      assert.ok(locale(lang).categories[products[id][3]])
    }
  }
  for (const lang of languages)
    assert.equal(new Set(units.map((u) => locale(lang).unit(u))).size, units.length)
  for (const id of [
    "arroz",
    "feijao",
    "cafe",
    "milho",
    "soja",
    "trigo",
    "algodao",
    "alho",
    "batata",
    "cana",
    "leite",
    "mandioca",
    "aves",
    "bovinos",
    "bubalinos",
    "caprinos",
    "ovinos",
    "suinos",
  ] as const)
    assert.ok(ids.includes(id))
})

// Synthetic inputs test arithmetic and wire formats in isolation. No market observations.
test("cost coverage rounds up once at the chosen unit and stresses only price", () => {
  assert.deepEqual(barter(100, 25, "sc60", 20, 8), { agreed: 4, exposed: 5, share: 50 })
  assert.equal(barter(100, 24, "sc60", 0)?.agreed, 5)
  assert.equal(barter(1, 3, "kg", 0)?.agreed, 0.334)
  assert.equal(barter(0.1 + 0.2, 0.1, "cab", 10)?.agreed, 3)
  assert.equal(barter(9, 4, "l", 10)?.exposed, 2.5)
  for (const bad of [-1, 0, NaN, Infinity]) {
    assert.equal(barter(30, bad, "kg", 0), null)
    assert.equal(barter(bad, 30, "kg", 0), null)
    assert.equal(barter(30, 2, "kg", 10, bad), null)
  }
  for (const bad of [10.5, -3, 100, NaN]) assert.equal(barter(30, 2, "kg", bad), null)
  assert.equal(readAmount(" 12,30 ", 2), 12.3)
  assert.equal(readAmount("12.3", 2), 12.3)
  for (const bad of ["", "1.000,00", "-3", "0", "1e2", "12.001", "Infinity", "1 234", "3,2.1"])
    assert.equal(readAmount(bad, 2), null)
})

test("USDT requires the correct pair, positive finite values and a fresh provider timestamp", () => {
  const now = Date.now(),
    payload = {
      symbol: "USDTBRL",
      lastPrice: "2.0000",
      priceChangePercent: "-0.50",
      closeTime: now,
    }
  const result = parseRate("Binance", payload, now)
  assert.deepEqual(result, {
    pair: "USDT/BRL",
    price: 2,
    change24h: -0.5,
    observedAt: now,
    source: "Binance",
  })
  assert.ok(!validRate(result, now + rateLifetime))
  for (const mod of [
    { symbol: "USDBRL" },
    { lastPrice: "NaN" },
    { lastPrice: "-1" },
    { lastPrice: "0" },
    { closeTime: now - rateLifetime },
    { closeTime: now + 1 },
    { closeTime: undefined },
  ])
    assert.equal(parseRate("Binance", { ...payload, ...mod }, now), null)
  assert.equal(
    parseRate("CoinGecko", { tether: { usd: 1, last_updated_at: now / 1000 } }, now),
    null,
  )
})
test("provider failure tries a labeled Tether reference and then fails closed", async (t) => {
  const seen: string[] = []
  const request: typeof fetch = async (url) => {
    seen.push(String(url))
    if (url === feeds.Binance) return new Response(null, { status: 403 })
    return Response.json({ tether: { brl: 2, last_updated_at: Math.floor(Date.now() / 1000) } })
  }
  const result = await currentRate(request)
  assert.equal(result?.source, "CoinGecko")
  assert.equal(result?.price, 2)
  assert.equal(result?.change24h, null)
  assert.deepEqual(seen, [feeds.Binance, feeds.CoinGecko])
  t.mock.method(globalThis, "fetch", async () => {
    throw new Error("offline")
  })
  const response = await usdt()
  assert.equal(response.status, 503)
  assert.equal(response.headers.get("cache-control"), "no-store")
  assert.deepEqual(await response.json(), { available: false, pair: "USDT/BRL" })
})

test("partial agreement never allocates more packages than available", () => {
  assert.deepEqual(balances(60, 10, "sc60", 20, 7, 50), { fixed: 3, without: -4, with: 2 })
  assert.deepEqual(balances(60, 10, "sc60", 20, 7, 100), { fixed: 7, without: -4, with: 10 })
  assert.deepEqual(balances(60, 10, "sc60", 20, 7, 0), { fixed: 0, without: -4, with: -4 })
  assert.deepEqual(balances(60, 10, "kg", 0, 7.5, 50), { fixed: 3.75, without: 15, with: 15 })
  for (const invalid of [-1, 100.01, 101, Infinity])
    assert.equal(balances(60, 10, "sc60", 20, 7, invalid), null)
  assert.equal(balances(60, 10, "sc60", 20, 7.5, 50), null)
})
