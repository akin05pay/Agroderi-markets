import { test, expect } from "@playwright/test"
import { salvador } from "../src/lib/desk"
test("eggs and Salvador tomato · phone replay and private report", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 })
  await page.goto("/pt/ovos")
  const ref = page.locator(".reference")
  await expect(ref).toContainText("CEASA-CE")
  await expect(ref).toContainText("Sem referência recente")
  await expect(ref).toContainText("30 DUZIAS")
  await expect(ref.locator("a").first()).toHaveAttribute("href", salvador("ovos")!.rows.at(-1)!.url)
  await page.goto("/pt/tomate")
  await expect(ref).toContainText("Salvador")
  await ref.getByText("Negociar contrato").click()
  await ref.getByText(/Pedir cotação/).click()
  await ref.getByText("Aceitar RFQ simulada").click()
  await ref.getByText("Avançar ao vencimento").click()
  await expect(ref).toContainText("Liquidado")
  await page.reload()
  await ref.getByText("Negociar contrato").click()
  await expect(ref).toContainText("Liquidado")
  await ref.getByText("Informar preço na minha região").click()
  await ref.getByLabel("R$ por embalagem").fill("100")
  await ref.getByText("Salvar relato").click()
  await expect(ref).toContainText("Registrado sem alterar")
  await ref.getByText("Salvar relato").click()
  await expect(ref).toContainText("Relato duplicado")
  await expect(ref).toContainText("Índice pendente")
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
})

test("AKIN draft shows evidence gap and converts only known quantities", async ({ page }) => {
  for (const [product, expected] of [
    ["ovos", "÷ 30"],
    ["tomate", "Sem peso líquido exato"],
  ]) {
    await page.goto("/pt/" + product)
    const panel = page.locator(".akin-pilot")
    await panel.locator("summary").click()
    await expect(panel).toContainText(expected)
    await expect(panel).toContainText("0/2")
    await expect(panel).toContainText("Cálculo suspenso")
  }
})
