import AkinPilot from "./AkinPilot"
import { useEffect, useState } from "react"
import { nameOf, type Product, type Lang, type Series } from "@/lib/market"
import { locale } from "@/lib/locale"
import {
  salvador,
  marketDay,
  observed,
  freshness,
  depth,
  executable,
  placeKey,
  type Place,
  type Forward,
} from "@/lib/desk"
import { demo, paperKey, restorePaper, type Paper } from "@/lib/paper"
import type { UsdtRate } from "@/lib/usdt"
import ForwardDesk from "./ForwardDesk"
import ReportForm from "./ReportForm"

function Timeline({ p, book, lang }: { p: Place; book: Forward[]; lang: Lang }) {
  const { date, num, t } = locale(lang)
  const physical = p.rows.filter((x) => x.day.length === 10).slice(-12)
  if (!physical.length) return null
  const trades = book.filter((x) => x.start >= physical[0].day)
  const values = [...physical.map((x) => x.cents), ...trades.map((x) => x.entry)]
  const low = Math.min(...values),
    high = Math.max(...values)
  const from = Date.parse(physical[0].day),
    to = Date.parse(physical.at(-1)!.day)
  const x = (day: string) => 12 + (276 * (Date.parse(day) - from)) / Math.max(1, to - from)
  const y = (c: number) => (high === low ? 50 : 86 - (72 * (c - low)) / (high - low))
  return (
    <details>
      <summary>
        {t(
          "Comparar físico e termos demo",
          "Compare physical and demo forwards",
          "Comparar físico y plazos demo",
        )}
      </summary>
      <p>
        <span className="up">● {p.source}</span> · <span className="yellow">◆ RFQ Demo</span> ·{" "}
        {p.unit}
      </p>
      <svg
        viewBox="0 0 300 100"
        className="w-full max-h-44"
        role="img"
        aria-label={t(
          "Negócios por data de cenário",
          "Fills by scenario date",
          "Operaciones por fecha de escenario",
        )}
      >
        {[14, 50, 86].map((n) => (
          <path key={n} d={`M0 ${n}H300`} stroke="#32404d" />
        ))}
        {physical.map((r) => (
          <circle key={r.day} cx={x(r.day)} cy={y(r.cents)} r="4" fill="#25d7a0">
            <title>{date(r.day) + " · R$ " + num(r.cents / 100)}</title>
          </circle>
        ))}
        {trades.map((r) => (
          <path
            key={r.id}
            transform={`translate(${x(r.start)} ${y(r.entry)})`}
            d="M0 -5L5 0L0 5L-5 0Z"
            fill="#ffc567"
          >
            <title>{date(r.start) + " · R$ " + num(r.entry / 100)}</title>
          </path>
        ))}
      </svg>
      <p>
        {date(physical[0].day)} → {date(physical.at(-1)!.day)} · R$ {num(low / 100)} –{" "}
        {num(high / 100)}
      </p>
      {physical
        .slice()
        .reverse()
        .map((r) => (
          <p key={r.day}>
            <a href={r.url} target="_blank" rel="noreferrer">
              {date(r.day)} →
            </a>{" "}
            · R$ {num(r.cents / 100)}{" "}
            {trades
              .filter((f) => f.start === r.day)
              .map((f) => (
                <span key={f.id} className="yellow">
                  {" "}
                  ◆ R$ {num(f.entry / 100)}
                </span>
              ))}
          </p>
        ))}
    </details>
  )
}
type Props = {
  product: Product
  lang: Lang
  s?: Series
  rate: UsdtRate | null
  preview: string | null
  open: () => void
  historical: boolean
}
export default function Reference({ product, lang, s, rate, preview, open, historical }: Props) {
  const l = locale(lang),
    { t, num } = l
  const date = (d: string) =>
    lang === "pt" && d.length === 10 ? d.split("-").reverse().join("/") : l.date(d)
  const ba = salvador(product)
  const [local, setLocal] = useState(!ba || (historical && !!s))
  const [mode, setMode] = useState("")
  const [a, setAccount] = useState<Paper | null>(null)
  const [failed, fail] = useState(false)
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000)
    return () => clearInterval(timer)
  }, [])
  useEffect(() => {
    if (preview) return
    try {
      setAccount(demo(product, restorePaper(sessionStorage.getItem(paperKey))))
    } catch {
      fail(true)
      setAccount(demo(product))
    }
  }, [product, preview])
  function save(next: Paper) {
    try {
      sessionStorage.setItem(paperKey, JSON.stringify(next))
      setAccount(next)
    } catch {
      fail(true)
    }
  }
  const history: Place = {
    product,
    grade: s?.quality ?? "",
    market: s ? s.market + " · " + s.region : "",
    zone:
      (
        {
          AM: "America/Manaus",
          AC: "America/Rio_Branco",
          BA: "America/Bahia",
          CE: "America/Fortaleza",
          MS: "America/Campo_Grande",
          MT: "America/Cuiaba",
          RO: "America/Porto_Velho",
          RR: "America/Boa_Vista",
        } as Record<string, string>
      )[s?.region ?? ""] ?? "America/Sao_Paulo",
    source: s?.source ?? "—",
    unit: s ? l.unit(s.unit) : "",
    wholesale: false,
    rows:
      s?.points.map(([day, value, , collectedAt, url]) => ({
        day,
        cents: Math.round(value * 100),
        url: url ?? s.url,
        collectedAt,
      })) ?? [],
  }
  const p = local ? history : ba!
  const today = marketDay(p.zone, now)
  const latest = p.rows.at(-1),
    sample = observed(p, today)
  const status = freshness(latest?.day, today)
  const book = (a?.forwards ?? []).filter((r) => r.key === placeKey(p))
  const d = depth(book, placeKey(p))
  const money = (n?: number | null) => (n ? "R$ " + num(n / 100) : "—")
  const side = (buy: boolean) =>
    sample.latest && p.wholesale ? money(executable(sample.latest.cents, d.used, 1, buy)) : "—"
  const fallback = t("Sem referência recente", "No recent reference", "Sin referencia reciente")
  return (
    <section className="panel padded reference">
      <div className="refhead">
        <strong>
          {nameOf(product, lang)} · {t("Mercado físico", "Physical market", "Mercado físico")}
        </strong>
        {ba && s && (
          <select
            aria-label={t("Praça de referência", "Reference market", "Plaza de referencia")}
            value={local ? "history" : "ba"}
            onChange={(e) => {
              setLocal(e.target.value === "history")
              setMode("")
            }}
          >
            <option value="ba">{ba.market}</option>
            <option value="history">{history.market}</option>
          </select>
        )}
      </div>
      {product === "ovos" && ba && s && !local && (
        <p>
          {history.market} · {money(history.rows.at(-1)?.cents)} / {history.unit} ·{" "}
          {date(history.rows.at(-1)!.day)} ·{" "}
          {freshness(history.rows.at(-1)?.day, today) === 2
            ? fallback
            : t("Histórico separado", "Separate history", "Histórico separado")}
        </p>
      )}
      <div className="refgrid">
        <div>
          <small>
            {p.market || "—"} · {p.grade}{" "}
            {p.wholesale && t("· Atacado", "· Wholesale", "· Mayorista")}
          </small>
          <strong>
            {money(latest?.cents)} / {p.unit || "—"}
          </strong>
          <span className={status ? "yellow" : "up"}>
            {
              [
                t("Cotação de hoje", "Today's quote", "Cotización de hoy"),
                t(
                  "Última cotação disponível",
                  "Latest available quote",
                  "Última cotización disponible",
                ),
                fallback,
              ][status]
            }
          </span>
          {latest && (
            <p>
              {date(latest.day)} ·{" "}
              <a href={latest.url} target="_blank" rel="noreferrer">
                {p.source} →
              </a>
            </p>
          )}
        </div>
        <div>
          <small>
            AKIN · {t("Referência observada", "Observed reference", "Referencia observada")}
          </small>
          <strong>
            {money(sample.latest?.cents)} / {p.unit || "—"}
          </strong>
          <p>
            {sample.latest && date(sample.latest.day) + " · "}
            {t("Índice pendente", "Index pending", "Índice pendiente")} · {sample.rows.length}{" "}
            {t("observações em 7 dias", "observations in 7 days", "observaciones en 7 días")}
          </p>
          <details>
            <summary>{t("Como conferir", "How to verify", "Cómo verificar")}</summary>
            <p>
              {t(
                "Leitura v1 · último preço publicado na janela, sem média. Não há metodologia aprovada nem base em pontos para esta praça. Um boletim não representa consenso.",
                "Reader v1 · last published price in the window, no average. No approved methodology or point base for this market. One bulletin is not consensus.",
                "Lectura v1 · último precio publicado, sin promedio. Sin metodología aprobada ni base en puntos para esta plaza. Un boletín no representa consenso.",
              )}
            </p>
            <p>
              {p.source} ·{" "}
              {date(new Date(Date.parse(today) - 6 * 86400000).toISOString().slice(0, 10))} →{" "}
              {date(today)}
            </p>
            {p.wholesale && (
              <p>
                {t(
                  "Coluna MAIS COMUM · em revisão. Publicação sem horário confirmado. Coleta",
                  "MAIS COMUM column · under review. Publication time unknown. Retrieved",
                  "Columna MAIS COMUM · en revisión. Hora de publicación desconocida. Recogida",
                )}{" "}
                {latest?.collectedAt}
              </p>
            )}
          </details>
          <AkinPilot p={p} lang={lang} month={today.slice(0,7)} />
        </div>
      </div>
      {rate && (
        <p>
          {!status && latest && (
            <>
              {money(latest.cents)} ≈ {num(latest.cents / 100 / rate.price)} USDT ·{" "}
            </>
          )}
          1 USDT = R$ {rate.price.toLocaleString(l.code, { maximumFractionDigits: 6 })} ·{" "}
          {rate.source} · {new Date(rate.observedAt).toISOString()}{" "}
          {t(
            "· câmbio atual, separado do histórico",
            "· current FX, separate from history",
            "· cambio actual, separado del historial",
          )}
        </p>
      )}
      <small>
        AgroDeri · RFQ Demo · {p.unit}{" "}
        {sample.latest && p.wholesale && " · " + date(sample.latest.day)}
      </small>
      <div className="refbook">
        <div>
          {t("Melhor compra", "Best bid", "Mejor compra")}
          <b>{side(false)}</b>
        </div>
        <div>
          {t("Melhor venda", "Best ask", "Mejor venta")}
          <b>{side(true)}</b>
        </div>
        <div>
          {t("Último negócio", "Last trade", "Última operación")}
          <b>{money(book[0]?.entry)}</b>
        </div>
      </div>
      {book[0] && (
        <p>
          {t("Cenário do último negócio", "Last trade scenario", "Escenario de última operación")} ·{" "}
          {date(book[0].start)}
        </p>
      )}
      <div className="actions">
        <button onClick={() => setMode(mode === "trade" ? "" : "trade")}>
          {t("Negociar contrato", "Trade contract", "Negociar contrato")}
        </button>
        <button onClick={() => setMode(mode === "report" ? "" : "report")}>
          {t(
            "Informar preço na minha região",
            "Report a local price",
            "Informar precio en mi región",
          )}
        </button>
      </div>
      {failed && (
        <p role="alert">
          {t(
            "Armazenamento indisponível. Operação não salva.",
            "Storage unavailable. Trade not saved.",
            "Almacenamiento no disponible. Operación no guardada.",
          )}
        </p>
      )}
      {mode === "report" && <ReportForm place={p} lang={lang} today={today} />}
      {mode === "trade" &&
        (p.wholesale && a ? (
          <ForwardDesk p={p} lang={lang} a={a} save={save} />
        ) : (
          <p>
            {t(
              "RFQ regional disponível em Salvador para ovos e tomate.",
              "Regional RFQ available in Salvador for eggs and tomatoes.",
              "RFQ regional disponible en Salvador para huevos y tomate.",
            )}{" "}
            <button onClick={open}>
              {t(
                "Treino com preços aleatórios",
                "Random price practice",
                "Práctica con precios aleatorios",
              )}
            </button>
          </p>
        ))}
      <Timeline p={p} book={book} lang={lang} />
    </section>
  )
}
