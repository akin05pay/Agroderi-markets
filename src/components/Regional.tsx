import { useEffect, useState } from "react"
import { locale } from "@/lib/locale"
import type { Lang, Product } from "@/lib/market"

type Row = {
  area: string
  source: string
  label: string
  price: number
  unit: string
  day: string
  stale: boolean
  url: string
  grade?: string
  variety?: string
  contract?: string
  origin?: string
}
export default function Regional({ product, lang }: { product: Product; lang: Lang }) {
  const { t, date, num } = locale(lang)
  const [rows, setRows] = useState<Row[] | null>(null)
  const [error, setError] = useState(false)
  useEffect(() => {
    const c = new AbortController()
    fetch("/api/v1/regional?product=" + product, { signal: c.signal })
      .then(async (res) => {
        if (!res.ok) throw Error()
        const data = await res.json()
        if (!c.signal.aborted) setRows(data.rows)
      })
      .catch(() => {
        if (!c.signal.aborted) setError(true)
      })
    return () => c.abort()
  }, [product])
  if (error)
    return (
      <p>
        {t("Referências indisponíveis", "References unavailable", "Referencias no disponibles")}
      </p>
    )
  if (!rows?.length) return null
  return (
    <details className="panel padded">
      <summary className="cursor-pointer">
        {t("Referências regionais", "Regional references", "Referencias regionales")} ·{" "}
        {rows.length} · {t("Em revisão", "Under review", "En revisión")}
      </summary>
      <p className="yellow my-3">
        {t(
          "Fontes secundárias. Confira data e embalagem antes de comparar.",
          "Secondary sources. Check dates and packaging before comparing.",
          "Fuentes secundarias. Revisa fechas y envases antes de comparar.",
        )}
      </p>
      <div className="max-h-96 overflow-y-auto">
        {rows.map((r, i) => (
          <article key={i} className="border-t border-white/10 py-3 text-sm">
            <strong>
              {r.area} · R$ {num(r.price)} · {r.unit.replace(/^R\$\//, "")}
            </strong>
            <p>
              {[
                r.label,
                r.variety,
                r.grade && t("Classe ", "Grade ", "Clase ") + r.grade,
                r.contract,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
            <p>
              {date(r.day)} {r.stale && t("· Defasado", "· Stale", "· Desactualizado")} ·{" "}
              <a className="up" href={r.url} target="_blank" rel="noreferrer">
                {r.source} ↗
              </a>{" "}
              {r.origin?.startsWith("https://") && (
                <a href={r.origin} target="_blank" rel="noreferrer">
                  {t("Origem", "Source", "Origen")} ↗
                </a>
              )}
            </p>
          </article>
        ))}
      </div>
    </details>
  )
}
