import { test } from "node:test"
import assert from "node:assert/strict"
import { GET } from "../src/app/api/v1/regional/route"
import data from "../data/regional.json"
import { ids, type Product } from "../src/lib/products"
test("secondary data retains provenance and stays separate by product", async () => {
  for (const r of data)
    assert.ok(
      ids.includes(r.product as Product) &&
        r.price > 0 &&
        r.area &&
        r.unit &&
        r.day &&
        r.url.startsWith("https://raw.githubusercontent.com/") &&
        r.source,
    )
  const get = (id: string) => GET(new Request("https://example.org/api/v1/regional?product=" + id))
  assert.equal((await get("unknown")).status, 400)
  const body = await (await get("tomate")).json()
  assert.equal(body.status, "pending")
  assert.ok(body.rows.length)
  for (const r of body.rows) {
    assert.equal(r.product, "tomate")
    assert.equal(typeof r.stale, "boolean")
  }
})
