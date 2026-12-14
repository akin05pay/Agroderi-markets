import { test, expect } from "@playwright/test"

test("interactive history, watchlist, comparison and product search", async ({ page }) => {
  const errors: string[] = []
  page.on("pageerror", (e) => errors.push(e.message))
  await page.goto("/")
  await expect(page.locator(".plot canvas").first()).toBeVisible()
  await expect(page.getByText("Dados demonstrativos")).toBeVisible()
  await page.getByRole("button", { name: "6M" }).click()
  await page.getByText("Indicadores").click()
  await expect(page.getByText("MM 7")).toBeVisible()
  await page.getByText("Sazonalidade").click()
  await expect(page.locator(".season>div")).toHaveCount(12)
  await page.getByRole("button", { name: "Minha lista", exact: true }).click()
  await page.reload()
  await expect(page.locator(".plot canvas").first()).toBeVisible()
  await expect(page.locator(".watch .row")).toHaveCount(7)
  await page.getByText("Comparar", { exact: true }).click()
  await expect(page.locator("tbody tr")).toHaveCount(2)
  await page.locator("nav").getByText("Screener").click()
  await page.getByRole("searchbox").fill("Cenoura")
  await expect(page.locator("tbody tr")).toHaveCount(2)
  await page.locator("tbody a").last().click()
  await expect(page.locator("h1")).toHaveText("Cenoura")
  await expect(page.locator(".location")).toContainText("CEASA-RJ")
  await page.keyboard.press("Control+k")
  await page.locator("dialog input").fill("uva")
  await page.locator("dialog a").first().click()
  await expect(page.locator("h1")).toHaveText("Uva Itália")
  expect(errors).toEqual([])
})
test("mobile layout and navigation in English and Spanish", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 })
  await page.goto("/en/tomate")
  await expect(page.locator("h1")).toHaveText("Tomato")
  await expect(page.locator(".plot canvas").first()).toBeVisible()
  await expect(page.locator(".search svg")).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
  await page.getByRole("button", { name: "EN", exact: true }).click()
  await page.getByText("Español").click()
  await expect(page.locator("html")).toHaveAttribute("lang", "es")
  await expect(page.locator("h1")).toHaveText("Tomate")
  await page.getByText("Índice Akin").click()
  await expect(page.getByText(/Pendiente de publicación/)).toBeVisible()
})
test("indexable public HTML, sitemap and protected endpoints", async ({ request }) => {
  const html = await (await request.get("/pt/tomate")).text()
  expect(html).toMatch(/<h1[^>]*>Tomate<\/h1>/)
  expect(html).toContain('rel="canonical"')
  expect(await (await request.get("/sitemap.xml")).text()).toContain("/es/cenoura")
  expect((await request.get("/api/admin")).status()).toBe(503)
  expect((await request.get("/pt/fake")).status()).toBe(404)
})

test.describe("Android direct link", () => {
  test.use({
    userAgent:
      "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Mobile Safari/537.36",
    viewport: { width: 360, height: 800 },
    isMobile: true,
    hasTouch: true,
  })

  test("loads and refreshes /pt/tomate without visiting the home page", async ({ page }) => {
    const response = await page.goto("/pt/tomate")
    expect(response?.status()).toBe(200)
    await expect(page.getByRole("heading", { name: "Tomate", exact: true })).toBeVisible()
    await expect(page.locator(".plot canvas").first()).toBeVisible()
    expect((await page.reload())?.status()).toBe(200)
    await expect(page.locator(".plot canvas").first()).toBeVisible()
  })
})

test("catalog on a phone opens an unquoted crop, saves it and estimates with manual inputs", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.route("**/api/v1/usdt", (r) => r.fulfill({ status: 503, json: { available: false } }))
  await page.goto("/pt/tomate")
  const ticker = page.getByRole("group", { name: "USDT/BRL" })
  await expect(ticker).toContainText("Indisponível")
  await page.getByRole("button", { name: "Culturas e produtos" }).click()
  const picker = page.locator("dialog")
  await expect(picker.locator("h3")).toHaveCount(9)
  await picker.locator("input").fill("soja")
  await picker.locator('a[href="/pt/soja"]').click()
  await expect(page.locator("h1")).toHaveText("Soja")
  await expect(page.getByText(/Sem cotações disponíveis/)).toBeVisible()
  await expect(page.locator(".plot")).toHaveCount(0)
  await page.getByRole("button", { name: "Minha lista", exact: true }).click()
  await page.reload()
  await expect(page.locator('.watch a[href="/pt/soja"]')).toContainText("Sem cotação")
  const calculator = page.locator(".barter")
  await expect(calculator.getByLabel("Unidade de entrega")).toHaveValue("sc60")
  await calculator.getByLabel("Moeda").selectOption("USDT")
  await calculator.getByLabel("Custo dos insumos").fill("100")
  await calculator.getByLabel("Preço líquido").fill("25")
  await expect(calculator.locator(".barter-values")).toHaveCount(0)
  await calculator.getByLabel("Usar taxa hipotética").check()
  await calculator.getByLabel("Taxa informada").fill("2,00")
  await expect(calculator.locator(".barter-values strong")).toHaveText([
    "8 × saca 60 kg",
    "9 × saca 60 kg",
  ])
  await expect(ticker).toContainText("Indisponível")
  await calculator.getByLabel("Colheita prevista").fill("8")
  await expect(calculator.getByText(/faltariam/)).toBeVisible()
  await calculator.getByText("Simular proteção de preço").click()
  await calculator.getByLabel("Parcela com preço combinado").fill("50")
  await expect(calculator.locator(".hedge strong")).toHaveText([
    "Faltam R$ 20,00",
    "Faltam R$ 10,00",
  ])
  await calculator.getByLabel("Unidade de entrega").selectOption("kg")
  await expect(calculator.getByLabel("Preço líquido")).toHaveValue("")
  await expect(calculator.getByLabel("Colheita prevista")).toHaveValue("")
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
})

test("provider reference is separate from demo prices and expires without a USD substitution", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 })
  let stale = false
  await page.route("**/api/v1/usdt", (r) =>
    r.fulfill({
      json: {
        pair: "USDT/BRL",
        price: 2,
        source: "Binance",
        change24h: -0.25,
        observedAt: Date.now() - (stale ? 301000 : 1000),
      },
    }),
  )
  await page.goto("/en/ovos")
  await expect(page.locator("h1")).toHaveText("Eggs")
  await expect(page.locator(".plot canvas").first()).toBeVisible()
  const ticker = page.getByRole("group", { name: "USDT/BRL" })
  await expect(ticker).toContainText("2.0000")
  await expect(ticker).toContainText("Binance")
  await expect(ticker).toContainText("UTC")
  await page.getByRole("button", { name: "Barter", exact: true }).click()
  await page.getByLabel("Currency").selectOption("USDT")
  await page.getByLabel("Input cost").fill("50")
  await page.getByLabel("Net price").fill("10")
  await expect(page.locator(".barter-values strong").first()).toHaveText("10 × doz")
  stale = true
  await page.getByLabel("Refresh USDT").click()
  await expect(ticker).toContainText("Unavailable")
  await expect(page.locator(".barter-values")).toHaveCount(0)
  await expect(page.getByText("Demo data", { exact: true })).toBeVisible()
  await page.locator("nav").getByText("Screener").click()
  await page.getByLabel("Category", { exact: true }).selectOption({ label: "Grains & coffee" })
  await page.getByRole("searchbox").fill("coffee")
  await page.locator('.unquoted a[href="/en/cafe"]').click()
  await expect(page.locator("h1")).toHaveText("Coffee")
})
