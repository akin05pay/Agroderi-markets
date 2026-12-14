import { expect, test } from "@playwright/test"

test("contracts convert USD separately, require USDT and respect feed expiry", async ({ page }) => {
  let stale = false
  await page.route("**/api/v1/usdt", (r) =>
    r.fulfill({
      json: {
        pair: "USDT/BRL",
        price: 5,
        source: "Binance",
        change24h: null,
        observedAt: Date.now() - (stale ? 301000 : 1000),
      },
    }),
  )
  await page.goto("/en/tomate?series=1&preview=contracts")
  const sheet = page.getByRole("dialog")
  await expect(sheet).toContainText("CEASA-RJ")
  await expect(sheet).toContainText("UTC")
  await sheet.getByLabel("Input currency").selectOption("USD")
  await sheet.getByLabel(/Forward price/).fill("100")
  const submit = sheet.getByText("Simulate contract", { exact: true })
  await expect(submit).toBeDisabled()
  await sheet.getByLabel(/Hypothetical USD\/BRL/).fill("5.25")
  await expect(sheet.locator("output")).toContainText("R$ 525.00 / kg")
  await expect(sheet.locator("output")).toContainText("105.00 USDT / kg")
  await sheet.getByLabel(/Quantity/).fill("10")
  await sheet.getByLabel(/Spot at expiry/).fill("85")
  await submit.click()
  await expect(sheet).toContainText("R$ 787.50")
  await expect(sheet).toContainText("157.50 USDT")
  stale = true
  await sheet.getByLabel("Refresh USDT").click()
  await expect(sheet).toContainText("expired")
  await expect(sheet).not.toContainText("157.50")
  await sheet.getByText("Edit scenario").click()
  await expect(submit).toBeDisabled()
  await sheet.getByLabel("Input currency").selectOption("BRL")
  await expect(sheet.getByLabel(/Forward price/)).toHaveValue("")
  await sheet.getByText("Physical · RFQ").click()
  await expect(page).toHaveURL(/series=1&preview=trade$/)
  await sheet.getByText("Contracts", { exact: true }).click()
  await sheet.getByLabel("Close", { exact: true }).click()
  await expect(page).toHaveURL(/\/en\/tomate\?series=1$/)
})

test("phone handles put premium, futures lots, swap direction and spot without listed quotes", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 })
  const writes: string[] = []
  page.on("request", (req) => {
    if (req.method() !== "GET") writes.push(req.url())
  })
  await page.route("**/api/v1/usdt", (r) => r.fulfill({ status: 503, json: { available: false } }))
  await page.goto("/pt/soja")
  await page.getByRole("button", { name: /Negociações/ }).click()
  const sheet = page.getByRole("dialog")
  const submit = sheet.getByText("Simular contrato", { exact: true })
  await expect(sheet).toContainText("Sem cotação")
  await sheet.getByText("Opções", { exact: true }).click()
  await sheet.getByLabel(/Quantidade/).fill("10")
  await sheet.getByLabel(/Exercício/).fill("100")
  await sheet.getByLabel(/Preço ao vencer/).fill("85")
  await sheet.getByLabel(/Prêmio/).fill("4")
  await expect(submit).toBeDisabled()
  await sheet.getByLabel("Usar taxa hipotética").check()
  await sheet.getByLabel("R$ por USDT").fill("5")
  await submit.click()
  await expect(sheet).toContainText("Taxa hipotética USDT/BRL")
  await expect(sheet).toContainText("R$ 110,00")
  await expect(sheet).toContainText("≈ 22,00 USDT")
  await sheet.getByText("Editar cenário").click()
  await sheet.getByText("Futuros", { exact: true }).click()
  await sheet.getByLabel("Nº de contratos").fill("2")
  await sheet.getByLabel(/Lote por/).fill("5")
  await sheet.getByLabel(/Entrada do futuro/).fill("100")
  await sheet.getByLabel(/Ajuste final/).fill("85")
  await submit.click()
  await expect(sheet).toContainText("R$ 150,00")
  await expect(sheet).toContainText("≈ 30,00 USDT")
  await sheet.getByText("Editar cenário").click()
  await sheet.getByText("Swap", { exact: true }).click()
  await sheet.getByText("Pago fixo").click()
  await sheet.getByLabel(/Quantidade/).fill("10")
  await sheet.getByLabel(/Preço fixo/).fill("100")
  await sheet.getByLabel(/Média variável/).fill("85")
  await submit.click()
  await expect(sheet).toContainText("R$ -150,00")
  await sheet.getByText("Editar cenário").click()
  await sheet.getByText("Spot", { exact: true }).click()
  await sheet.getByLabel("Moeda dos preços").selectOption("USDT")
  await sheet.getByLabel(/Quantidade/).fill("10")
  await sheet.getByLabel(/Preço à vista/).fill("20")
  await submit.click()
  await expect(sheet).toContainText("Valor bruto")
  await expect(sheet).toContainText("R$ 1.000,00")
  await expect(sheet).toContainText("≈ 200,00 USDT")
  expect(await sheet.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  await expect(page).toHaveURL(/\/pt\/soja\?preview=contracts$/)
  expect(writes).toEqual([])
})
