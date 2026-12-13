import { useEffect, useMemo, useState } from "react"
import {
  AreaChart,
  ChartColumn,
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
import { type Series, type Lang, latest, nameOf, windowed } from "@/lib/market"
import { locale } from "@/lib/locale"
import Chart, { type Style } from "./Chart"
import { Delta, Fruit } from "./Basics"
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
}: {
  options: Series[]
  select: (n: number) => void
  s: Series
  lang: Lang
  favorite: boolean
  toggle: () => void
  search: () => void
  demo: boolean
}) {
  const l = locale(lang),
    { t, num, unit } = l
  const [months, setMonths] = useState(s.frequency === "month" ? 0 : 12)
  const [average, setAverage] = useState(false)
  const [style, setStyle] = useState<Style>("area")
  const [large, setLarge] = useState(false)
  const [menu, setMenu] = useState(false)
  const points = useMemo(() => windowed(s.points, months), [months, s])
  const p = latest(s)
  const styles = [
    ["area", AreaChart, t("Área", "Area", "Área")],
    ["line", LineChart, t("Linha", "Line", "Línea")],
    ["bars", ChartColumn, t("Barras", "Bars", "Barras")],
  ] as const
  const Icon = styles.find((x) => x[0] === style)![1]
  useEffect(() => {
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") {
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
                      onClick={() => {
                        setStyle(key)
                        setMenu(false)
                      }}
                    >
                      <Symbol size={16} />
                      {name}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <button
              aria-pressed={average && points.length >= 7}
              disabled={points.length < 7}
              onClick={() => setAverage(!average)}
              title={t(
                "Média móvel de 7 observações",
                "7-observation moving average",
                "Media móvil de 7 observaciones",
              )}
            >
              <ChartNoAxesCombined size={18} />
              {average && points.length >= 7
                ? t("MM 7", "MA 7", "MM 7")
                : t("Indicadores", "Indicators", "Indicadores")}
            </button>
          </div>
          <div className="flex ml-auto gap-3">
            <button title={t("Baixar JSON", "Download JSON", "Descargar JSON")} onClick={download}>
              <Download size={17} />
            </button>
            <button
              title={t("Tela cheia", "Fullscreen", "Pantalla completa")}
              onClick={() => setLarge(!large)}
            >
              {large ? <Minimize size={17} /> : <Maximize size={17} />}
            </button>
          </div>
        </div>
        <Chart points={points} lang={lang} style={style} average={average && points.length >= 7} />
      </section>
      <Analysis s={s} points={points} lang={lang} />
    </>
  )
}
