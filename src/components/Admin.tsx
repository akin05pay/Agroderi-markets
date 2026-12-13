import { useState } from "react"
import { locale } from "@/lib/locale"
import { nameOf, type Lang } from "@/lib/market"
import type { Quote } from "@/lib/validation"
type Pending = Quote & { id: string; imported_at: string; observed_at: string | null }
export default function Admin({ lang }: { lang: Lang }) {
  const l = locale(lang),
    { t } = l
  const [token, setToken] = useState("")
  const [rows, setRows] = useState<Pending[]>()
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  async function load(id?: string, status?: string) {
    setBusy(true)
    setError("")
    const headers = { Authorization: "Bearer " + token, "Content-Type": "application/json" }
    try {
      if (id) {
        const result = await fetch("/api/admin", {
          method: "PATCH",
          headers,
          body: JSON.stringify({ id, status }),
        })
        if (!result.ok) throw new Error()
      }
      const r = await fetch("/api/admin", { headers, cache: "no-store" })
      if (!r.ok) throw new Error()
      setRows(await r.json())
    } catch {
      setError(
        t(
          "Verifique a configuração, o token e o estado da cotação.",
          "Check configuration, token and quote status.",
          "Revise la configuración, el token y el estado.",
        ),
      )
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="panel padded">
      <h2>{l.admin}</h2>
      <form
        className="filters"
        onSubmit={(e) => {
          e.preventDefault()
          load()
        }}
      >
        <input
          type="password"
          autoComplete="off"
          value={token}
          placeholder="Admin token"
          aria-label="Admin token"
          onChange={(e) => {
            setRows(undefined)
            setToken(e.target.value)
          }}
          disabled={busy}
          required
        />
        <button className="primary" disabled={busy}>
          {t("Carregar pendências", "Load pending", "Cargar pendientes")}
        </button>
      </form>
      {error && <p role="alert">{error}</p>}
      {rows?.length === 0 && <p>{t("Nenhuma pendência", "Queue empty", "Sin pendientes")}</p>}
      {rows?.map((r) => (
        <article key={r.id}>
          <strong>
            {nameOf(r.product, lang)} · {r.day} · R$ {r.price}/{l.unit(r.unit)}
          </strong>
          <p>
            {r.market} · {r.region} · {l.grade(r.quality)} · {l.method(r.cultivation)} ·{" "}
            <a target="_blank" rel="noreferrer" href={r.url}>
              {r.source} ↗
            </a>
          </p>
          <p>
            {t("Observação", "Observed", "Observación")} {r.observed_at || l.unknown} ·{" "}
            {t("Importação", "Import", "Importación")} {r.imported_at}
          </p>
          <div className="flex gap-6 mt-3">
            <button disabled={busy} className="up" onClick={() => load(r.id, "approved")}>
              {t("Aprovar", "Approve", "Aprobar")}
            </button>
            <button disabled={busy} className="down" onClick={() => load(r.id, "rejected")}>
              {t("Rejeitar", "Reject", "Rechazar")}
            </button>
          </div>
        </article>
      ))}
    </section>
  )
}
