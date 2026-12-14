import { categories } from "./products"
import { languages, type Lang } from "./market"
export function locale(l: Lang) {
  const index = languages.indexOf(l)
  const t = (pt: string, en: string, es: string) => [pt, en, es][index]
  const code = t("pt-BR", "en-US", "es-ES")
  const num = (n: number) =>
    n.toLocaleString(code, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  const signed = (n: number) => (n > 0 ? "+" : "") + num(n)
  const date = (d: string) =>
    new Date(d).toLocaleDateString(code, {
      timeZone: "UTC",
      day: d.length > 7 ? "2-digit" : undefined,
      month: "short",
      year: "numeric",
    })
  const month = (i: number) =>
    new Date(Date.UTC(2020, i, 1))
      .toLocaleDateString(code, { timeZone: "UTC", month: "short" })
      .replace(".", "")
  const unknown = t("Não informado", "Not provided", "Sin informar")
  const unitLabels: Record<string, string> = {
    un: t("un", "unit", "ud"),
    dz: t("dz", "doz", "doc"),
    l: "L",
    sc50: t("saca 50 kg", "50 kg bag", "saco 50 kg"),
    sc60: t("saca 60 kg", "60 kg bag", "saco 60 kg"),
    cx20: t("caixa 20 kg", "20 kg box", "caja 20 kg"),
    cx22: t("caixa 22 kg", "22 kg box", "caja 22 kg"),
    arroba15: t("arroba 15 kg", "15 kg arroba", "arroba 15 kg"),
    cab: t("cabeça", "head", "cabeza"),
  }
  const unit = (u: string) => unitLabels[u] ?? u
  const grade = (v: string | null) => (!v || v === "unknown" ? unknown : v)
  const method = (v: string) =>
    v === "organic"
      ? t("Orgânico", "Organic", "Orgánico")
      : v === "conventional"
        ? t("Convencional", "Conventional", "Convencional")
        : unknown
  return {
    code,
    categories: categories.map((names) => names[index]),
    catalog: t("Culturas e produtos", "Crops & products", "Cultivos y productos"),
    noPrice: t("Sem cotação", "No quote", "Sin cotización"),
    grade,
    method,
    cultivation: t("Cultivo", "Growing method", "Cultivo"),
    t,
    num,
    signed,
    date,
    month,
    unknown,
    unit,
    product: t("Produto", "Product", "Producto"),
    price: t("Preço", "Price", "Precio"),
    market: t("Mercado", "Market", "Mercado"),
    change: t("Variação", "Change", "Variación"),
    source: t("Fonte", "Source", "Fuente"),
    region: t("Região", "Region", "Región"),
    quality: t("Qualidade", "Grade", "Calidad"),
    demo: t("Dados demonstrativos", "Demo data", "Datos de demostración"),
    empty: t("Sem cotações disponíveis", "No quotes available", "Sin cotizaciones disponibles"),
    watch: t("Minha lista", "Watchlist", "Mi lista"),
    compare: t("Comparar", "Compare", "Comparar"),
    admin: t("Validação de cotações", "Quote review", "Validación de cotizaciones"),
    akin: t("Índice Akin", "Akin Index", "Índice Akin"),
    search: t("Buscar produto", "Search products", "Buscar producto"),
    close: t("Fechar", "Close", "Cerrar"),
  }
}
