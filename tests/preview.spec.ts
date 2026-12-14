import { expect, test } from "@playwright/test"

test("phone keeps preview above navigation and the simulated purchase local", async ({ page }) => {
  const writes: string[] = []
  page.on("request", (req) => {
    if (req.method() !== "GET") writes.push(req.url())
  })
  await page.route("**/api/v1/usdt", (r) => r.fulfill({ status: 503, json: { available: false } }))
  await page.setViewportSize({ width: 320, height: 780 })
  await page.goto("/pt/tomate")
  await expect(page.locator(".plot canvas").first()).toBeVisible()
  await expect(page.locator(".chart-foot summary")).toHaveText("Velas semanais")
  const button = page.getByRole("button", { name: /Negociações/ })
  for (const [width, height] of [
    [320, 640],
    [320, 780],
    [360, 780],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height })
    await expect(button).toBeInViewport({ ratio: 1 })
    expect(
      await button.evaluate(
        (el) =>
          el.getBoundingClientRect().bottom <=
          document.querySelector("nav")!.getBoundingClientRect().top,
      ),
    ).toBe(true)
  }
  await page.getByRole("button", { name: "Ver minha lista" }).click()
  await expect(page.locator("#watchlist")).toBeInViewport()
  await page.getByRole("button", { name: "Gráfico", exact: true }).click()
  await page.getByTitle("Tela cheia").click()
  await expect(page.locator(".large")).toContainText("Dados demonstrativos")
  await button.click()
  const sheet = page.getByRole("dialog")
  await sheet.getByText("Físico · RFQ").click()
  await expect(sheet).toContainText("Em desenvolvimento")
  await expect(sheet.locator("input[type=password]")).toHaveCount(0)
  const review = sheet.getByText("Revisar simulação")
  await expect(review).toBeDisabled()
  await sheet.getByText("Quero comprar").click()
  await expect(sheet.getByLabel("Preço por kg")).toHaveValue("")
  await sheet.getByLabel("Quantidade").fill("125,50")
  await sheet.getByLabel("Preço por kg").fill("3,50")
  await sheet.getByLabel("Entrega").selectOption({ label: "Em 60 dias" })
  await review.click()
  await expect(sheet).toContainText("Custo bruto")
  await expect(sheet).toContainText("R$ 439,25")
  await expect(sheet).toContainText("Em 60 dias")
  await expect(sheet).toContainText("Indisponível")
  await expect(sheet).not.toContainText("≈")
  await expect(page).toHaveURL(/\/pt\/tomate\?preview=trade$/)
  await sheet.getByText("Editar valores").click()
  await expect(sheet.getByLabel("Quantidade")).toHaveValue("125,50")
  await page.keyboard.press("Escape")
  await expect(sheet).toHaveCount(0)
  await expect(page.locator(".large")).toBeVisible()
  await expect(page).toHaveURL(/\/pt\/tomate$/)
  await expect(button).toBeFocused()
  await button.click()
  await sheet.getByText("Físico · RFQ").click()
  await expect(sheet.getByLabel("Quantidade")).toHaveValue("")
  await page.goBack()
  await expect(sheet).toHaveCount(0)
  expect(writes).toEqual([])
})

test("shared preview uses selected market, clears input on unit change and respects expiring USDT", async ({
  page,
}) => {
  let stale = false
  await page.route("**/api/v1/usdt", (r) =>
    r.fulfill({
      json: {
        pair: "USDT/BRL",
        source: "Binance",
        price: 2,
        change24h: null,
        observedAt: Date.now() - (stale ? 301000 : 1000),
      },
    }),
  )
  await page.goto("/en/tomate?series=1&preview=trade")
  const sheet = page.getByRole("dialog")
  await expect(sheet).toContainText("CEASA-RJ")
  const quantity = sheet.getByLabel("Quantity")
  await quantity.fill("10")
  await sheet.getByLabel("Price per kg").fill("3")
  await sheet.getByLabel("Unit").selectOption("cx20")
  await expect(quantity).toHaveValue("")
  await expect(sheet.getByLabel("Price per")).toHaveValue("")
  await quantity.fill("1.25")
  await expect(quantity).toHaveAttribute("aria-invalid", "true")
  await quantity.fill("5")
  await sheet.getByLabel("Price per").fill("10")
  await sheet.getByText("Review simulation").click()
  await expect(sheet).toContainText("Gross revenue")
  await expect(sheet).toContainText("≈ 25.00 USDT")
  await expect(sheet).toContainText("Binance")
  await expect(sheet).toContainText("UTC")
  stale = true
  await sheet.getByLabel("Refresh USDT").click()
  await expect(sheet).toContainText("Unavailable")
  await expect(sheet).not.toContainText("≈")
  await sheet.getByText("Finish simulation").click()
  await expect(page).toHaveURL(/\/en\/tomate\?series=1$/)
  await expect(page.locator(".chart-foot")).toContainText("Monthly")
  await page.getByRole("button", { name: "Chart type" }).click()
  await expect(page.getByRole("button", { name: "Weekly candles" })).toBeDisabled()
})

test("an unquoted crop offers a simulation and a direct path to barter", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await page.route("**/api/v1/usdt", (r) => r.fulfill({ status: 503, json: { available: false } }))
  await page.goto("/es/soja")
  await page.getByRole("button", { name: /Negociaciones/ }).click()
  const sheet = page.getByRole("dialog")
  await expect(sheet).toContainText("Sin cotización")
  await expect(sheet.getByLabel("Unidad")).toHaveValue("sc60")
  await expect(sheet.getByLabel(/Precio a plazo/)).toHaveValue("")
  await sheet.getByText("Físico · RFQ").click()
  await sheet.getByText("Simular canje y cobertura").click()
  await expect(sheet).toHaveCount(0)
  await expect(page.locator("nav .active")).toHaveText("Barter")
  await expect(page.locator(".barter")).toBeVisible()
})
