import { notFound } from "next/navigation"
import { ids, languages, nameOf, type Lang, type Product } from "@/lib/market"
import { isDemo, readSeries, readIndex } from "@/lib/store"
import { locale } from "@/lib/locale"
import { site } from "@/lib/site"
import Terminal from "@/components/Terminal"
export const dynamic = "force-dynamic"
type Props = { params: Promise<{ lang: Lang; slug?: string[] }> }
function resolve({ lang, slug }: Awaited<Props["params"]>) {
  const product = (slug?.[0] ?? "tomate") as Product
  if (!languages.includes(lang) || !ids.includes(product) || (slug && slug.length > 1)) notFound()
  return product
}
export async function generateMetadata({ params }: Props) {
  const p = await params
  const id = resolve(p)
  const { t } = locale(p.lang)
  const url = (l: Lang) => site + "/" + l + "/" + id
  return {
    title:
      nameOf(id, p.lang) +
      " · " +
      t(
        "Mercado agrícola e barter",
        "Agricultural markets and barter",
        "Mercados agrícolas y canje",
      ) +
      " | AgroDeri Markets",
    description:
      t(
        "Simule a troca de insumos por produção e consulte séries agrícolas disponíveis",
        "Estimate harvest needed for inputs and explore available agricultural data",
        "Simula el canje de insumos por producción y consulta las series agrícolas disponibles",
      ) +
      " · " +
      nameOf(id, p.lang) +
      (isDemo() ? " · " + locale(p.lang).demo : ""),
    alternates: {
      canonical: url(p.lang),
      languages: Object.fromEntries(languages.map((l) => [l, url(l)])),
    },
  }
}
export default async function Page({ params }: Props) {
  const p = await params
  const product = resolve(p)
  const [series, index] = await Promise.all([readSeries({ focus: product }), readIndex()])
  return (
    <Terminal
      key={p.lang + product}
      lang={p.lang}
      product={product}
      series={series}
      demo={isDemo()}
      index={index}
    />
  )
}
