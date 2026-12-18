import { test, expect } from "@playwright/test"
import { paperKey } from "../src/lib/paper"

test("phone automatic balance, spot, futures and reset stay inside one tab", async ({ page }) => {
  const writes: string[] = []
  page.on("request", (r) => {
    if (r.method() !== "GET") writes.push(r.url())
  })
  await page.route("**/api/v1/usdt", (r) => r.fulfill({ status: 503, json: { available: false } }))
  await page.addInitScript(() => {
    Object.defineProperty(window, "ethereum", {
      get() {
        throw new Error("Demo accessed a real wallet")
      },
    })
  })
  const errors: string[] = []
  page.on("pageerror", (error) => errors.push(error.message))
  await page.setViewportSize({ width: 360, height: 800 })
  await page.goto("/pt/soja")
  await page.getByText("Trader Demo", { exact: true }).click()
  const d = page.getByRole("dialog")
  await expect(page).toHaveURL(/\/pt\/soja\?preview=trader$/)
  await expect(d).toContainText("Sem dinheiro real")
  await expect(d.getByRole("button", { name: /^Vender/ })).toBeInViewport()
  await d.getByText("Spot", { exact: true }).click()
  await d.getByLabel("Pausar preços").click()
  const move = d.getByLabel("Avançar um tick")
  await d.getByRole("button", { name: /^Comprar/ }).click()
  await move.click()
  await d.getByRole("button", { name: /Posições \(1\)/ }).click()
  await d.getByText("Vender lote #1").click()
  await d.getByText("Voltar ao gráfico").click()
  await d.getByText("Futuros", { exact: true }).click()
  await d.getByLabel("Contratos").fill("2")
  await d.getByLabel("Lote ·").fill("5")
  await d.getByRole("button", { name: /^Vender/ }).click()
  await move.click()
  await d.getByRole("button", { name: /Posições \(1\)/ }).click()
  await expect(d).toContainText("59 ticks")
  await page.reload()
  await d.getByRole("button", { name: /Posições \(1\)/ }).click()
  await d.getByText("Encerrar posição #2").click()
  await d.getByText("Histórico", { exact: true }).click()
  await expect(d).toContainText("#2 · Futuros · Venda")
  await expect(d).toContainText("#1 · Spot · Compra")
  await d.getByText("Carteira", { exact: true }).click()
  page.once("dialog", (dialog) => dialog.accept())
  await d.getByText("Reiniciar treino").click()
  await expect(d).toContainText("Posições (0)")
  await expect
    .poll(() =>
      page.evaluate((k) => JSON.parse(sessionStorage.getItem(k)!).history.length, paperKey),
    )
    .toEqual(0)
  await d.getByLabel("Fechar").click()
  await expect(page).toHaveURL(/\/pt\/soja$/)
  expect(writes).toEqual([])
  expect(errors).toEqual([])
})

test("automatic ticks pause on exit and never change historical farm data", async ({ page }) => {
  await page.route("**/api/v1/usdt", (r) => r.fulfill({ status: 503, json: { available: false } }))
  await page.goto("/en/tomate")
  const original = await page.locator(".price-line").innerText()
  await page.getByText("Trader Demo", { exact: true }).click()
  const d = page.getByRole("dialog")
  await expect(d.getByText("34 ticks", { exact: true })).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(d).toHaveCount(0)
  expect(await page.locator(".price-line").innerText()).toBe(original)
  await page.getByText("Trader Demo", { exact: true }).click()
  await expect(d.getByText("34 ticks", { exact: true })).toBeVisible()
  await d.getByLabel("Pause prices").click()
  await d.getByLabel("Practice asset").selectOption("milho")
  await expect(d).toContainText("33 ticks")
  await expect(d).toContainText("10,000.00 USDT")
})

test("compact phone switches derivatives and retains both trade actions", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto("/pt/tomate?preview=trader")
  const d = page.getByRole("dialog")
  await d.getByText("Opções", { exact: true }).click()
  await d.getByRole("combobox", { name: /Opção/ }).selectOption("call")
  await expect(d.getByLabel(/Strike/)).not.toHaveValue("")
  await expect(d.getByLabel(/Prêmio por unidade/)).not.toHaveValue("")
  await d.getByRole("button", { name: /^Comprar/ }).click()
  await d.getByText("Perpétuo", { exact: true }).click()
  await d.getByRole("combobox", { name: /Alavancagem/ }).selectOption("5")
  await d.getByRole("button", { name: /^Vender/ }).click()
  await expect(d).toContainText("Posições (2)")
  expect(await d.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1)
})

test("mobile ticket discloses automatic credit and keeps it out of trading profit", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await page.goto("/pt/soja?preview=trader")
  const d = page.getByRole("dialog")
  await d.getByLabel("Pausar preços").click()
  await d.getByLabel("Contratos").fill("1000")
  const buy = d.getByRole("button", { name: /^Comprar/ })
  await expect(buy).toContainText("Crédito virtual")
  await expect(d.getByText(/Entrada · R\$/)).toBeInViewport()
  await buy.click()
  await expect(d.getByRole("status")).toContainText("#1 · 1/20 abertas")
  const account = await page.evaluate((key) => JSON.parse(sessionStorage.getItem(key)!), paperKey)
  expect(account.realized).toBe(0)
  expect(account.credits).toBe(account.positions[0].reserve)
  expect(account.usdt).toBe(0)
})
