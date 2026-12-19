import { useEffect, useMemo, useState } from "react"
import {
  AreaChart,
  ChartColumn,
  ListFilter,
  ChartCandlestick,
  Info,
  LineChart,
  ChevronDown,
  Star,
  MapPin,
  Maximize,
  Minimize,
  Download,
  ChartNoAxesCombined,
  CalendarDays,
} from "lucide-react"
import { type Series, type Lang, latest, nameOf, windowed, weeklyCandles } from "@/lib/market"
import { locale } from "@/lib/locale"
import Chart, { type Style } from "./Chart"
import { Delta, Fruit } from "./Basics"
import { TradeButton } from "./TradePreview"
import { Analysis } from "./Analysis"

export default function QuoteChart({
  options,
  select,
  s,
  lang,
  favorite,
  toggle,
  search,
  demo,
  preview,
}: {
  options: Series[]
  select: (n: number) => void
  s: Series
  lang: Lang
  favorite: boolean
  toggle: () => void
  search: () => void
  demo: boolean
  preview: (mode: "contracts" | "trader") => void
}) {
  const l = locale(lang),
    { t, num, unit } = l
  const [months, setMonths] = useState(s.frequency === "month" ? 0 : 12)
  const [average, setAverage] = useState(false)
  const [preferred, setStyle] = useState<Style>(s.frequency === "day" ? "candles" : "area")
  const [large, setLarge] = useState(false)
  const [menu, setMenu] = useState(false)
  const points = useMemo(() => windowed(s.points, months), [months, s])
  const p = latest(s)
  const candles = useMemo(
    () => (s.frequency === "day" ? weeklyCandles(points) : []),
    [points, s.frequency],
  )
  // Avoid ending the chart on an older close when the latest week has only one observation.
  const canGroup = candles.length >= 2 && candles.at(-1)?.last === p[0]
  const style = preferred === "candles" && !canGroup ? "area" : preferred
  const weekly = style === "candles"
  const canAverage = (weekly ? candles.length : points.length) >= 7
  const frequency = weekly
    ? t("Velas semanais", "Weekly candles", "Velas semanales")
    : s.frequency === "day"
      ? t("Diário", "Daily", "Diario")
      : t("Mensal", "Monthly", "Mensual")
  const styles = [
    ["candles", ChartCandlestick, t("Velas semanais", "Weekly candles", "Velas semanales")],
    ["area", AreaChart, t("Área", "Area", "Área")],
    ["line", LineChart, t("Linha", "Line", "Línea")],
    ["bars", ChartColumn, t("Barras", "Bars", "Barras")],
  ] as const
  const Icon = styles.find((x) => x[0] === style)![1]
  useEffect(() => {
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape" && !document.querySelector("dialog[open]")) {
        setLarge(false)
        setMenu(false)
      }
    }
    window.addEventListener("keydown", escape)
    return () => window.removeEventListener("keydown", escape)
  }, [])
  function download() {
    const blob = new Blob(
      [
        JSON.stringify(
          {
            demo,
            currency: "BRL",
            ...s,
            points: points.map(([period, price, observedAt, importedAt, url]) => ({
              period,
              price,
              observedAt: observedAt ?? null,
              importedAt: importedAt ?? null,
              url: url || s.url,
            })),
          },
          null,
          2,
        ),
      ],
      { type: "application/json" },
    )
    const link = document.createElement("a")
    link.href = URL.createObjectURL(blob)
    link.download = s.product + (demo ? "-demo" : "") + ".json"
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  }
  return (
    <>
      <section className={"panel chart-card " + (large ? "large" : "")}>
        {large && (
          <div className={"badge self-start m-2 mb-0 " + (demo ? "demo" : "")}>
            <Info size={14} />
            {demo ? l.demo : s.source}
          </div>
        )}
        <div className="quote-head">
          <div className="flex items-center gap-3 flex-wrap">
            <button onClick={search} className="title">
              <Fruit id={s.product} size={40} />
              <h1>{nameOf(s.product, lang)}</h1>
              <ChevronDown size={18} />
            </button>
            <button onClick={toggle} aria-pressed={favorite} aria-label={l.watch}>
              <Star
                size={19}
                className={favorite ? "yellow" : ""}
                fill={favorite ? "currentColor" : "none"}
              />
            </button>
            <span className="sep" />
            <label className="location">
              <MapPin size={15} />
              {s.market}
              {options.length > 1 && (
                <>
                  <ChevronDown size={14} />
                  <select
                    aria-label={l.market}
                    value={options.indexOf(s)}
                    onChange={(e) => select(Number(e.target.value))}
                  >
                    {options.map((o, i) => (
                      <option key={i} value={i}>
                        {o.market} · {o.region} · {unit(o.unit)} · {l.grade(o.quality)} ·{" "}
                        {l.method(o.cultivation)} · {o.source}
                      </option>
                    ))}
                  </select>
                </>
              )}
            </label>
          </div>
          <small>
            {t("Série histórica", "Historical series", "Serie histórica")} · {s.source} ·{" "}
            {l.date(p[0])}{" "}
            {Date.now() - Date.parse(p[0]) > 7 * 86400000 &&
              t("· Sem referência recente", "· No recent reference", "· Sin referencia reciente")}
          </small>
          <div className="price-line">
            <strong>R$ {num(p[1])}</strong>
            <span>/ {unit(s.unit)}</span>
            <div
              title={t(
                "Desde a observação anterior",
                "Since previous observation",
                "Desde la observación anterior",
              )}
            >
              <Delta points={s.points} labels={l} full />
            </div>
            <small>
              <CalendarDays size={14} />
              {l.date(p[0])}
              {weekly &&
                " · " +
                  t("var. desde ", "change since ", "var. desde ") +
                  new Date(s.points.at(-2)![0]).toLocaleDateString(l.code, { timeZone: "UTC" })}
            </small>
          </div>
        </div>
        <div className="toolbar">
          <div className="ranges">
            {[1, 3, 6, 12, 24, 0].map((m) => (
              <button key={m} aria-pressed={months === m} onClick={() => setMonths(m)}>
                {m === 0 ? t("Tudo", "All", "Todo") : m < 12 ? m + "M" : m / 12 + t("A", "Y", "A")}
              </button>
            ))}
          </div>
          <div className="tools">
            <span className="sep" />
            <div className="relative">
              <button
                aria-label={t("Tipo de gráfico", "Chart type", "Tipo de gráfico")}
                aria-expanded={menu}
                onClick={() => setMenu(!menu)}
              >
                <Icon size={18} />
                <ChevronDown size={13} />
              </button>
              {menu && (
                <div className="popover">
                  {styles.map(([key, Symbol, name]) => (
                    <button
                      key={key}
                      disabled={key === "candles" && !canGroup}
                      aria-pressed={key === style}
                      onClick={() => {
                        setStyle(key)
                        setMenu(false)
                      }}
                    >
                      <Symbol size={16} />
                      {name}
                    </button>
                  ))}
                  {!canGroup && (
                    <small className="muted">
                      {t(
                        "Velas exigem ao menos duas semanas com dois dias observados, incluindo a última.",
                        "Candles require at least two weeks with two observed days, including the latest week.",
                        "Las velas requieren al menos dos semanas con dos días observados, incluida la última.",
                      )}
                    </small>
                  )}
                </div>
              )}
            </div>
            <button
              aria-pressed={average && canAverage}
              disabled={!canAverage}
              onClick={() => setAverage(!average)}
              title={
                weekly
                  ? t(
                      "Média dos últimos 7 fechamentos semanais disponíveis",
                      "Average of the last 7 available weekly closes",
                      "Media de los últimos 7 cierres semanales disponibles",
                    )
                  : t(
                      "Média móvel de 7 observações",
                      "7-observation moving average",
                      "Media móvil de 7 observaciones",
                    )
              }
            >
              <ChartNoAxesCombined size={18} />
              {average && canAverage
                ? t("MM 7", "MA 7", "MM 7")
                : t("Indicadores", "Indicators", "Indicadores")}
            </button>
          </div>
          <div className="flex ml-auto gap-3">
            {!large && (
              <button
                className="phone-label"
                aria-label={t("Ver minha lista", "View watchlist", "Ver mi lista")}
                onClick={() => {
                  const list = document.getElementById("watchlist")
                  list?.focus({ preventScroll: true })
                  list?.scrollIntoView({ block: "start" })
                }}
              >
                <ListFilter size={18} className="mx-auto" />
              </button>
            )}
            <button title={t("Baixar JSON", "Download JSON", "Descargar JSON")} onClick={download}>
              <Download size={17} />
            </button>
            <button
              title={
                large
                  ? t("Sair da tela cheia", "Exit fullscreen", "Salir de pantalla completa")
                  : t("Tela cheia", "Fullscreen", "Pantalla completa")
              }
              aria-pressed={large}
              onClick={() => setLarge(!large)}
            >
              {large ? <Minimize size={17} /> : <Maximize size={17} />}
            </button>
          </div>
        </div>
        <Chart
          points={points}
          lang={lang}
          style={style}
          candles={weekly ? candles : undefined}
          average={average && canAverage}
        />
        <div className="chart-foot">
          {weekly ? (
            <details>
              <summary>
                <ChartCandlestick size={16} />
                {frequency}
                <Info size={14} />
              </summary>
              <p>
                {t(
                  "Cada vela reúne pelo menos dois dias da mesma semana, de segunda a domingo. Abertura e fechamento usam a primeira e a última observação disponíveis no recorte. Máxima e mínima são os extremos observados. Não há dados intradiários.",
                  "Each candle groups at least two days in a Monday–Sunday week. Open and close are the first and last observations in range. High and low are observed extremes. No intraday data.",
                  "Cada vela agrupa al menos dos días de una semana de lunes a domingo. Apertura y cierre son la primera y la última observación del periodo. Máximo y mínimo son los extremos observados. No hay datos intradía.",
                )}
              </p>
            </details>
          ) : (
            <span>
              <Icon size={16} />
              {frequency}
            </span>
          )}
          {large && <TradeButton lang={lang} open={preview} />}
        </div>
      </section>
      <Analysis s={s} points={points} lang={lang} />
    </>
  )
}
