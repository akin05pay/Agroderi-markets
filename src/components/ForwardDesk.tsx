import { useState } from "react"
import {
  accept,
  advance,
  depth,
  executable,
  placeKey,
  request,
  type Place,
  type Forward,
} from "@/lib/desk"
import type { Lang } from "@/lib/market"
import type { Paper } from "@/lib/paper"
import { labels } from "./paper/format"
import { locale } from "@/lib/locale"
export default function ForwardDesk({
  p,
  lang,
  a,
  save,
}: {
  p: Place
  lang: Lang
  a: Paper
  save: (a: Paper) => void
}) {
  const { t, brl, tether, currency } = labels(lang, a)
  const { date } = locale(lang)
  const latest = p.rows.at(-1)!
  const [start, setStart] = useState(p.rows.at(-2)?.day ?? latest.day)
  const [due, setDue] = useState(latest.day)
  const [qty, setQty] = useState("1")
  const [buy, setBuy] = useState(true)
  const [q, setQ] = useState<Forward | null>(null)
  const rows = (a.forwards ?? []).filter((r) => r.key === placeKey(p))
  const d = depth(rows, placeKey(p))
  const spot = p.rows.find((r) => r.day === start)!
  const first = Math.max(0, 50 - d.used)
  const avg = executable(spot.cents, d.used, Number(qty), buy)
  const lock = (a.forwards ?? []).reduce((n, r) => n + (r.state === "closed" ? 0 : r.reserve), 0)
  const pnl = (f: Forward, x: number) =>
    Math.max(-f.reserve, (x - f.entry) * f.quantity * (f.buy ? 1 : -1))
  return (
    <div>
      <h3>
        {t(
          "Termo · simulação com boletins anteriores",
          "Forward · wholesale replay",
          "Plazo · repetición mayorista",
        )}
      </h3>
      <p>
        {t("Contraparte simulada", "Simulated dealer", "Contraparte simulada")} · AgroDeri Demo · 1
        USDT = R$ {currency(a.usdtRate)} (
        {t("hipótese fixa da sessão", "fixed session assumption", "supuesto fijo de sesión")})
      </p>
      <div className="fields" onChange={() => setQ(null)}>
        <label>
          {t("Data do cenário", "Scenario date", "Fecha del escenario")}
          <select value={start} onChange={(e) => setStart(e.target.value)}>
            {p.rows.map((x) => (
              <option key={x.day} value={x.day}>
                {date(x.day)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("Vencimento", "Expiry", "Vencimiento")}
          <input type="date" value={due} onChange={(e) => setDue(e.target.value)} />
        </label>
        <label>
          {t("Direção", "Side", "Dirección")}
          <select value={buy ? "buy" : "sell"} onChange={(e) => setBuy(e.target.value === "buy")}>
            <option value="buy">{t("Comprar", "Buy", "Comprar")}</option>
            <option value="sell">{t("Vender", "Sell", "Vender")}</option>
          </select>
        </label>
        <label>
          {t("Caixas", "Boxes", "Cajas")} · {p.unit}
          <input
            type="number"
            min="1"
            max={d.available}
            step="1"
            value={qty}
            onChange={(e) => setQty(e.target.value)}
          />
        </label>
      </div>
      <p>
        {t("Físico no início", "Opening physical", "Físico inicial")} {brl(spot.cents)} ·{" "}
        {t("Média executável", "Executable average", "Promedio ejecutable")} {avg ? brl(avg) : "—"}
      </p>
      <button
        disabled={!avg || due <= start}
        onClick={() => setQ(request(a, p, start, due, Number(qty), buy, crypto.randomUUID()))}
      >
        {t("Pedir cotação de termo", "Request forward quote", "Solicitar cotización a plazo")} · RFQ
      </button>
      {due <= start && (
        <p>
          {t(
            "Escolha vencimento posterior.",
            "Choose a later expiry.",
            "Elige un vencimiento posterior.",
          )}
        </p>
      )}
      {q && (
        <article>
          <h3>
            {t("Resposta simulada", "Simulated response", "Respuesta simulada")} · {brl(q.entry)} ×{" "}
            {q.quantity}
          </h3>
          <p>
            {t(
              "Exposição e margem integral",
              "Exposure and full margin",
              "Exposición y margen total",
            )}{" "}
            {brl(q.reserve)} ≈ {tether(q.reserve)} ·{" "}
            {t("Taxas e custo inicial", "Fees and initial cost", "Comisiones y costo inicial")} 0
          </p>
          <p>
            {t("Livre após aceite", "Free after acceptance", "Libre tras aceptar")}{" "}
            {tether(Math.max(0, a.usdt - q.reserve))} ·{" "}
            {t("Crédito de teste", "Test credit", "Crédito de prueba")}{" "}
            {tether(Math.max(0, q.reserve - a.usdt))}
          </p>
          <p>
            −10% → {tether(pnl(q, Math.round(q.entry * 0.9)))} · +10% →{" "}
            {tether(pnl(q, Math.round(q.entry * 1.1)))}
          </p>
          <p>
            {t(
              "Compra recebe (físico no vencimento − termo) × caixas. Venda inverte o sinal. Perda limitada à margem. Sem boletim exato, a margem permanece bloqueada.",
              "Buyer receives (expiry physical − forward) × boxes. Seller reverses sign. Loss capped at margin. Missing exact bulletin locks margin.",
              "Compra recibe (físico final − plazo) × cajas. Venta invierte signo. Pérdida limitada al margen. Sin boletín exacto el margen sigue bloqueado.",
            )}
          </p>
          <button
            onClick={() => {
              save(accept(a, p, q, new Date().toISOString()))
              setQ(null)
            }}
          >
            {t("Aceitar RFQ simulada", "Accept simulated RFQ", "Aceptar RFQ simulada")}
          </button>
        </article>
      )}
      <h3>
        {t("Liquidez simulada", "Simulated liquidity", "Liquidez simulada")} · {p.unit}
      </h3>
      <p>
        {t("Tesouraria", "Treasury", "Tesorería")} {d.treasury} +{" "}
        {t("mesa disponível", "dealer available", "mesa disponible")} {d.available} +{" "}
        {t("comprometido", "committed", "comprometido")} {d.used} = {d.total}
      </p>
      <p>
        {t(
          "Compra e venda compartilham o limite da mesa. Primeiras 50 caixas ±1%, demais ±2%. Sem emissão ou transferência de tokens.",
          "Bids and asks share dealer capacity. First 50 boxes ±1%, rest ±2%. No token issuance or transfer.",
          "Compra y venta comparten el límite. Primeras 50 cajas ±1%, resto ±2%. Sin emisión ni transferencia de tokens.",
        )}
      </p>
      <div className="refbook">
        <b>{t("Caixas", "Boxes", "Cajas")}</b>
        <b>{t("Compra", "Bid", "Compra")}</b>
        <b>{t("Venda", "Ask", "Venta")}</b>
        {[first, d.available - first].map((n, i) =>
          n > 0 ? (
            <div key={i} style={{ display: "contents" }}>
              <span>{n}</span>
              <span>{brl(executable(spot.cents, i * 50, 1, false)!)}</span>
              <span>{brl(executable(spot.cents, i * 50, 1, true)!)}</span>
            </div>
          ) : null,
        )}
      </div>
      <p>
        {t("Saldo livre", "Available", "Disponible")} {tether(a.usdt)} ·{" "}
        {t("Margem RFQ total", "Total RFQ margin", "Margen RFQ total")} {tether(lock)} · Trader Demo{" "}
        {tether(a.positions.reduce((n, r) => n + r.reserve, 0))}
      </p>
      {rows.map((f) => (
        <article key={f.id}>
          <strong>
            {f.buy ? t("Compra", "Buy", "Compra") : t("Venda", "Sell", "Venta")} · {date(f.start)} →{" "}
            {date(f.due)} · {f.quantity} × {brl(f.entry)}
          </strong>
          <p>
            {t("Relógio do cenário", "Scenario clock", "Reloj del escenario")} ·{" "}
            {date(f.state === "open" ? f.start : f.due)} · {t("Aceite", "Accepted", "Aceptación")}{" "}
            {new Date(f.acceptedAt).toLocaleString(locale(lang).code, { timeZone: p.zone })} (
            {p.zone}) · 1 USDT = R$ {currency(f.rate)}
          </p>
          {f.state === "closed" ? (
            <p>
              {t("Liquidado", "Settled", "Liquidado")} · ({brl(f.exit!)} − {brl(f.entry)}) ×{" "}
              {f.quantity} × {f.buy ? 1 : "−1"} → {brl(f.pnl!)} ≈ {tether(f.pnl!)} ·{" "}
              <a href={f.source} target="_blank" rel="noreferrer">
                SDE-BA ↗
              </a>
            </p>
          ) : (
            <>
              <p>
                {t("Margem", "Margin", "Margen")} {tether(f.reserve)}
              </p>
              {f.state === "pending" && (
                <p className="yellow">
                  {t(
                    "Pendente · sem boletim da mesma data, praça, classe e unidade.",
                    "Pending · no matching date, market, grade and unit.",
                    "Pendiente · sin boletín de la misma fecha, plaza, clase y unidad.",
                  )}
                </p>
              )}
              <button
                onClick={() => {
                  setQ(null)
                  save(advance(a, p, f.id))
                }}
              >
                {t("Avançar ao vencimento", "Advance to expiry", "Avanzar al vencimiento")}
              </button>
            </>
          )}
        </article>
      ))}
    </div>
  )
}
