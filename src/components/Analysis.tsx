import { useState } from "react"
import {
  Activity,
  ArrowDownLeft,
  ArrowUpRight,
  ChartNoAxesCombined,
  Clock3,
  Sigma,
} from "lucide-react"
import {
  stats,
  seasonal,
  comparison,
  monthlySources,
  type Lang,
  type Point,
  type Series,
  latest,
  nameOf,
} from "@/lib/market"
import { locale } from "@/lib/locale"
import { Fruit } from "./Basics"

export function Compare({ s, series, lang }: { s: Series; series: Series[]; lang: Lang }) {
  const { t, num, compare, unit, source, market, price } = locale(lang)
  const { months, grouped } = comparison(series, s)
  const [period, setPeriod] = useState("")
  const active = months.includes(period) ? period : months[0]
  const rows = grouped
    .filter((x) => x.months.has(active))
    .map((x) => ({ ...x.s, value: x.months.get(active)! }))
    .sort((a, b) => a.value - b.value)
  return (
    <section className="panel padded">
      <div className="flex items-center justify-between flex-wrap gap-3 mb-5">
        <h2 className="flex items-center gap-2">
          <Fruit id={s.product} />
          {compare} {s.source === "Agrolink" ? "Agrolink" : "CEASAs"} · {nameOf(s.product, lang)}
        </h2>
        {active && (
          <select
            aria-label={t("Mês", "Month", "Mes")}
            value={active}
            onChange={(e) => setPeriod(e.target.value)}
          >
            {months.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        )}
      </div>
      {rows.length ? (
        <>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>{market}</th>
                  <th>
                    {price} (R$/{unit(s.unit)})
                  </th>
                  <th>{source}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={i}>
                    <td>
                      {r.market} · {r.region}
                    </td>
                    <td>
                      <div
                        className="bar"
                        style={{ width: (r.value / rows.at(-1)!.value) * 100 + "%" }}
                      />
                      {num(r.value)}
                    </td>
                    <td>
                      {monthlySources(r, active).map((url, i, sources) => (
                        <a key={url} href={url} className="block" target="_blank" rel="noreferrer">
                          {r.source}
                          {sources.length > 1 ? " · " + (i + 1) : ""}
                        </a>
                      ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="note">
            {t(
              "Média das observações disponíveis no mês ou preço mensal da fonte. Meses podem estar incompletos.",
              "Mean of available observations or reported monthly price. Months may be incomplete.",
              "Promedio de registros disponibles o precio mensual publicado. Los meses pueden estar incompletos.",
            )}{" "}
            {s.quality && s.quality !== "unknown"
              ? s.quality
              : t(
                  "Qualidade não informada. Comparação indicativa.",
                  "Grade unknown. Indicative comparison.",
                  "Calidad desconocida. Comparación orientativa.",
                )}
          </p>
        </>
      ) : (
        <p>
          {t(
            "Sem mês em comum para esta unidade e qualidade.",
            "No shared month for this unit and grade.",
            "No hay meses comunes para esta unidad y calidad.",
          )}
        </p>
      )}
    </section>
  )
}
export function Details({ s, lang }: { s: Series; lang: Lang }) {
  const l = locale(lang),
    { t, unknown } = l
  const p = latest(s)
  return (
    <section className="panel padded">
      <h2 className="flex gap-2 items-center">
        <Clock3 size={17} />
        {t("Sobre a cotação", "Quote details", "Sobre la cotización")}
      </h2>
      <dl>
        {[
          [
            l.source,
            <a key="source" target="_blank" rel="noreferrer" href={s.url}>
              {s.source} <ArrowUpRight className="inline" size={13} />
            </a>,
          ],
          [l.market, s.market],
          [l.region, s.region],
          [l.quality, l.grade(s.quality)],
          [l.cultivation, l.method(s.cultivation)],
          [t("Unidade", "Unit", "Unidad"), "R$ / " + l.unit(s.unit)],
          [t("Referência", "Period", "Período"), l.date(p[0])],
          [t("Horário", "Time", "Hora"), p[2] || unknown],
        ].map(([k, v]) => (
          <div key={String(k)}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
export function Analysis({ s, points, lang }: { s: Series; points: Point[]; lang: Lang }) {
  const [tab, setTab] = useState(0)
  const { t, num, date, month, price, unit, source, unknown } = locale(lang)
  const labels = [
    t("Estatísticas", "Statistics", "Estadísticas"),
    t("Sazonalidade", "Seasonality", "Estacionalidad"),
    t("Histórico", "History", "Historial"),
  ]
  const values = stats(points),
    months = seasonal(s)
  const max = Math.max(...months.map((x) => x ?? 0))
  const info = [
    [t("Máxima", "High", "Máximo"), values.high, ArrowUpRight, "up"],
    [t("Mínima", "Low", "Mínimo"), values.low, ArrowDownLeft, "down"],
    [t("Média", "Mean", "Media"), values.avg, ChartNoAxesCombined, "blue"],
    [t("Desvio padrão", "Std. deviation", "Desv. estándar"), values.deviation, Sigma, "purple"],
  ] as const
  return (
    <section className="panel">
      <div className="tabs flex items-center">
        {labels.map((label, i) => (
          <button key={label} className={tab === i ? "active" : ""} onClick={() => setTab(i)}>
            {label}
          </button>
        ))}
      </div>
      {tab === 0 ? (
        <>
          <div className="metrics">
            {info.map(([label, value, Icon, color]) => (
              <div key={label}>
                <span>
                  <Icon size={16} className={color} />
                  {label}
                </span>
                <strong>R$ {num(value)}</strong>
              </div>
            ))}
          </div>
          <div className="period">
            <Activity size={15} />
            {points.length} {t("observações", "observations", "observaciones")} ·{" "}
            {date(points[0][0])} — {date(points.at(-1)![0])}
          </div>
        </>
      ) : tab === 1 ? (
        <div className="padded">
          <div className="season">
            {months.map((v, i) => (
              <div key={i}>
                <small>{v ? num(v) : "—"}</small>
                <div style={{ height: ((v || 0) * 128) / max }} />
                {month(i)}
              </div>
            ))}
          </div>
          <p className="note">
            {t(
              "Média por mês do ano em todo o histórico",
              "Average by calendar month over full history",
              "Promedio por mes en toda la serie",
            )}{" "}
            · R$/{unit(s.unit)}
          </p>
        </div>
      ) : (
        <div className="scroll history">
          <table>
            <thead>
              <tr>
                <th>{t("Data", "Date", "Fecha")}</th>
                <th>
                  {price} (R$/{unit(s.unit)})
                </th>
                <th>{t("Horário", "Time", "Hora")}</th>
                <th>{source}</th>
              </tr>
            </thead>
            <tbody>
              {points
                .slice()
                .reverse()
                .map(([day, v, time, , url]) => (
                  <tr key={day}>
                    <td>{date(day)}</td>
                    <td>{num(v)}</td>
                    <td>{time || unknown}</td>
                    <td>
                      <a href={url || s.url}>
                        {s.source} <ArrowUpRight className="inline" size={13} />
                      </a>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
