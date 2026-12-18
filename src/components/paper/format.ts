import type { Lang, Product } from "@/lib/market"
import { locale } from "@/lib/locale"
import { planningUnits } from "@/lib/products"
import type { Channel, Paper } from "@/lib/paper"

export function labels(lang: Lang, account: Paper | null) {
  const { t, code, num, unit } = locale(lang)
  const token = (cents: number, rate: number) =>
    (cents / 100 / rate).toLocaleString(code, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 8,
    })
  return {
    t,
    lang,
    num,
    brl: (cents: number) => "R$ " + num(cents / 100),
    tether: (cents: number) => token(cents, account?.usdtRate ?? 1) + " USDT",
    agd: (cents: number) => token(cents, account?.agdRate ?? 1) + " AGD",
    currency: (rate: number) =>
      rate.toLocaleString(code, { minimumFractionDigits: 2, maximumFractionDigits: 6 }),
    unit: (product: Product) => unit(planningUnits[product] ?? "kg"),
    instrument: {
      spot: "Spot",
      perp: t("Perpétuo", "Perpetual", "Perpetuo"),
      forward: t("Termo", "Forward", "Plazo"),
      option: t("Opções", "Options", "Opciones"),
      swap: "Swap",
      future: t("Futuros", "Futures", "Futuros"),
    },
    channel: (way: Channel) => (way === "Card" ? t("Cartão", "Card", "Tarjeta") : way),
    side: (buy: boolean) => (buy ? t("Compra", "Buy", "Compra") : t("Venda", "Sell", "Venta")),
    reason: {
      closed: t("Manual", "Manual", "Manual"),
      expired: t("Vencimento", "Expiry", "Vencimiento"),
      limit: t("Limite da reserva", "Reserve limit", "Límite de reserva"),
    },
  }
}
export type Labels = ReturnType<typeof labels>
