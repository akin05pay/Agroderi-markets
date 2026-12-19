import { useEffect, useState, type FormEvent } from "react"
import { reportSchema, type Place, type Report } from "@/lib/desk"
import type { Lang } from "@/lib/market"
import { locale } from "@/lib/locale"

const api = "/api/v1/reports",
  key = "agro.reports.local.v1"
type Entry = { payload: Report; status: string; time: number }
export default function ReportForm({
  place: p,
  lang,
  today,
}: {
  place: Place
  lang: Lang
  today: string
}) {
  const { t, date, num } = locale(lang)
  const [rows, setRows] = useState<Entry[]>([])
  const [mode, setMode] = useState("loading")
  const [message, say] = useState("")
  const [busy, setBusy] = useState(false)
  const error = t(
    "Não foi possível salvar ou ler o histórico.",
    "Cannot save or load history.",
    "No se pudo guardar o leer el historial.",
  )
  useEffect(() => {
    fetch(api)
      .then((r) => {
        if (!r.ok) throw Error()
        return r.json()
      })
      .then((data) => {
        setRows(data.local ? JSON.parse(localStorage.getItem(key) ?? "[]") : data.rows)
        setMode(data.local ? "local" : "server")
      })
      .catch(() => say(error))
  }, [error])
  const roles = {
    producer: t("Produtor", "Producer", "Productor"),
    buyer: t("Comprador", "Buyer", "Comprador"),
    seller: t("Vendedor", "Seller", "Vendedor"),
  }
  const kinds = {
    sale: t("Venda realizada", "Completed sale", "Venta realizada"),
    purchase: t("Compra realizada", "Completed purchase", "Compra realizada"),
    ask: t("Oferta de venda", "Ask", "Oferta de venta"),
    bid: t("Oferta de compra", "Bid", "Oferta de compra"),
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const values = Object.fromEntries(new FormData(event.currentTarget))
    const result = reportSchema.safeParse({
      ...values,
      price: Number(values.price),
      quantity: Number(values.quantity),
      product: p.product,
    })
    if (!result.success || result.data.day > today)
      return say(t("Confira os campos.", "Check fields.", "Revisa los campos."))
    setBusy(true)
    try {
      const payload = result.data,
        time = Date.now()
      const prior: Entry[] = mode === "local" ? JSON.parse(localStorage.getItem(key) ?? "[]") : rows
      let status = 201
      if (mode === "local") {
        if (prior.some((r) => JSON.stringify(r.payload) === JSON.stringify(payload))) status = 409
        else if (prior.filter((r) => time - r.time < 3600000).length >= 10) status = 429
      } else
        status = (
          await fetch(api, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          })
        ).status
      if (status === 409)
        return say(t("Relato duplicado.", "Duplicate report.", "Reporte duplicado."))
      if (status === 429)
        return say(t("Limite de 10 por hora.", "10 per hour limit.", "Límite de 10 por hora."))
      if (status !== 201) throw Error()
      const next = [{ payload, status: "pending", time }, ...prior]
      if (mode === "local") localStorage.setItem(key, JSON.stringify(next))
      setRows(next)
      say(
        t(
          "Registrado sem alterar o índice.",
          "Saved without changing the index.",
          "Guardado sin modificar el índice.",
        ),
      )
    } catch {
      say(error)
    } finally {
      setBusy(false)
    }
  }
  return (
    <form onSubmit={submit}>
      <p className="yellow">
        {mode === "local"
          ? t(
              "Teste local · somente neste navegador. Sem envio à rede.",
              "Local test · this browser only. No submission.",
              "Prueba local · solo este navegador. Sin envío.",
            )
          : mode === "server"
            ? t(
                "Privado · sujeito a revisão",
                "Private · subject to review",
                "Privado · sujeto a revisión",
              )
            : "…"}
      </p>
      <div className="fields">
        <label>
          {t("Perfil", "Role", "Perfil")}
          <select name="role">
            {Object.entries(roles).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("Observação", "Observation", "Observación")}
          <select name="kind">
            {Object.entries(kinds).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("Praça", "Market", "Plaza")}
          <input required name="market" defaultValue={p.market} />
        </label>
        <label>
          {t("Classificação", "Grade", "Clase")}
          <input required name="grade" defaultValue={p.grade} />
        </label>
        <label>
          {t("Embalagem", "Package", "Envase")}
          <input required name="unit" defaultValue={p.unit} />
        </label>
        <label>
          {t("Quantidade", "Quantity", "Cantidad")}
          <input required type="number" name="quantity" min="0.001" step="0.001" defaultValue="1" />
        </label>
        <label>
          {t("R$ por embalagem", "BRL per package", "BRL por envase")}
          <input required type="number" name="price" min="0.01" step="0.01" />
        </label>
        <label>
          {t("Data", "Date", "Fecha")}
          <input required name="day" type="date" defaultValue={today} max={today} />
        </label>
      </div>
      <button disabled={busy || mode === "loading"}>
        {t("Salvar relato", "Save report", "Guardar reporte")}
      </button>
      <p role="status">{message}</p>
      <h3>{t("Meus relatos", "My reports", "Mis reportes")}</h3>
      {rows
        .filter((r) => r.payload.product === p.product)
        .map(({ payload: r, status }, i) => (
          <p key={i}>
            {date(r.day)} · {r.market} · {kinds[r.kind]} · {r.grade} · {r.quantity} × {r.unit} · R${" "}
            {num(r.price)} · {status}
          </p>
        ))}
      <p>
        {t(
          "Sem faixa regional validada para comparação.",
          "No verified regional range for comparison.",
          "Sin rango regional validado para comparar.",
        )}
      </p>
    </form>
  )
}
