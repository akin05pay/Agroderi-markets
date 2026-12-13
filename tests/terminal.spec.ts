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
