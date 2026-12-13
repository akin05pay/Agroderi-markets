import Link from "next/link"
import { useRef, useState, useEffect } from "react"
import { ArrowDownUp, ArrowRight, Plus, Search, Star, X, ListFilter } from "lucide-react"
import {
  ids,
  products,
  change,
  latest,
  nameOf,
  type Series,
  type Product,
  type Lang,
} from "@/lib/market"
import { locale } from "@/lib/locale"
import { Fruit, Spark, Delta } from "./Basics"

type Props = { lang: Lang; series: Series[]; watch: Product[]; toggle: (id: Product) => void }
const normalize = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "")
export function Watch({
  lang,
  series,
  watch,
  product,
  manage,
  screen,
  choose,
}: {
  choose: () => void
  lang: Lang
  series: Series[]
  watch: Product[]
  product: Product
  manage: () => void
  screen: () => void
}) {
  const l = locale(lang),
    { t } = l
  return (
    <section className="panel watch">
      <div className="watch-head">
        <h2>
          <ListFilter size={18} />
          {l.watch}
        </h2>
        <button onClick={manage} aria-label={t("Editar lista", "Edit list", "Editar lista")}>
          <Plus size={21} />
        </button>
      </div>
      <div className="watch-cols">
        <span>{l.product}</span>
        <span />
        {t("Último", "Last", "Último")}
        <span>Var. %</span>
      </div>
      <div className="watch-body">
        {watch.map((id) => {
          const s = series.find((row) => row.product === id)
          return (
            <Link
              prefetch={false}
              onNavigate={choose}
              key={id}
              href={"/" + lang + "/" + id}
              className={"watch-cols row " + (id === product ? "chosen" : "")}
            >
              <span>
                <Fruit id={id} size={27} />
                <span>
                  {nameOf(id, lang)}
                  <small>{s ? s.market + " · " + l.unit(s.unit) : "—"}</small>
                </span>
              </span>
              {s ? (
                <>
                  <Spark points={s.points} />
                  <span>{l.num(latest(s)[1])}</span>
                  <Delta points={s.points} labels={l} />
                </>
              ) : (
                <span>—</span>
              )}
            </Link>
          )
        })}
        {!watch.length && (
          <button className="padded" onClick={manage}>
            + {l.search}
          </button>
        )}
      </div>
      <button className="watch-foot" onClick={screen}>
        {t("Abrir screener", "Open screener", "Abrir screener")}
        <ArrowRight size={15} />
      </button>
    </section>
  )
}
export function Picker({
  lang,
  watch,
  toggle,
  close,
  edit,
}: Omit<Props, "series"> & { close: (chosen?: boolean) => void; edit: boolean }) {
  const l = locale(lang)
  const ref = useRef<HTMLDialogElement>(null)
  const [q, setQ] = useState("")
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  const results = ids.filter((id) => normalize(nameOf(id, lang)).includes(normalize(q)))
  return (
    <dialog
      ref={ref}
      onCancel={() => close()}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="padded">
        <div className="flex justify-between mb-4">
          <h2>{edit ? l.watch : l.search}</h2>
          <button onClick={() => close()} aria-label={l.close}>
            <X size={18} />
          </button>
        </div>
        <label className="input">
          <Search size={17} />
          <input
            aria-label={l.search}
            placeholder={l.search}
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
        <div className="results">
          {results.map((id) => (
            <div className="flex items-center" key={id}>
              <Link
                prefetch={false}
                className="flex items-center flex-1 gap-3"
                href={"/" + lang + "/" + id}
                onClick={() => close(true)}
              >
                <Fruit id={id} />
                {nameOf(id, lang)}
              </Link>
              <button
                className={watch.includes(id) ? "yellow" : ""}
                aria-label={l.watch + " · " + nameOf(id, lang)}
                aria-pressed={watch.includes(id)}
                onClick={() => toggle(id)}
              >
                <Star size={18} fill={watch.includes(id) ? "currentColor" : "none"} />
              </button>
            </div>
          ))}
          {!results.length && <p>{l.empty}</p>}
        </div>
      </div>
    </dialog>
  )
}
export function Screener({ lang, series, watch, toggle, choose }: Props & { choose: () => void }) {
  const l = locale(lang),
    { t } = l
  const [q, setQ] = useState(""),
    [market, setMarket] = useState(""),
    [method, setMethod] = useState(""),
    [cat, setCat] = useState(-1),
    [sort, setSort] = useState(0)
  const rows = series.filter(
    (s) =>
      (!method || method === s.cultivation) &&
      (!market || s.market === market) &&
      (cat === -1 || products[s.product][3] === cat) &&
      normalize(nameOf(s.product, lang)).includes(normalize(q)),
  )
  const metric = (s: Series) =>
    Math.abs(sort) === 1 ? latest(s)[1] : (change(s.points)?.percent ?? 0)
  if (sort) rows.sort((a, b) => Math.sign(sort) * (metric(a) - metric(b)))
  return (
    <section className="panel padded">
      <h2>Screener</h2>
      <div className="filters">
        <input
          type="search"
          aria-label={l.search}
          placeholder={l.search}
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <select
          aria-label={l.cultivation}
          value={method}
          onChange={(e) => setMethod(e.target.value)}
        >
          <option value="">{l.cultivation}</option>
          {["organic", "conventional", "unknown"].map((v) => (
            <option key={v} value={v}>
              {l.method(v)}
            </option>
          ))}
        </select>
        <select aria-label={l.market} value={market} onChange={(e) => setMarket(e.target.value)}>
          <option value="">{l.market}</option>
          {[...new Set(series.map((s) => s.market))].map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
        <select
          aria-label={t("Categoria", "Category", "Categoría")}
          value={cat}
          onChange={(e) => setCat(+e.target.value)}
        >
          {[
            t("Todas as categorias", "All categories", "Todas las categorías"),
            t("Frutas", "Fruit", "Frutas"),
            t("Legumes", "Vegetables", "Verduras"),
            t("Folhas", "Greens", "Hojas"),
          ].map((x, i) => (
            <option key={x} value={i - 1}>
              {x}
            </option>
          ))}
        </select>
      </div>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th>{l.product}</th>
              <th>{l.market}</th>
              <th>{l.quality}</th>
              <th>{l.cultivation}</th>
              <th>{t("Data", "Date", "Fecha")}</th>
              {[l.price, l.change].map((v, i) => (
                <th key={v}>
                  <button onClick={() => setSort(sort === i + 1 ? -sort : i + 1)}>
                    {v}
                    <ArrowDownUp size={14} />
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((s, i) => (
              <tr key={i}>
                <td>
                  <div className="flex gap-3">
                    <button
                      aria-label={l.watch + " · " + nameOf(s.product, lang)}
                      onClick={() => toggle(s.product)}
                    >
                      <Star
                        size={15}
                        className={watch.includes(s.product) ? "yellow" : ""}
                        fill={watch.includes(s.product) ? "currentColor" : "none"}
                      />
                    </button>
                    <Link
                      prefetch={false}
                      onNavigate={choose}
                      className="flex gap-2 items-center"
                      href={
                        "/" +
                        lang +
                        "/" +
                        s.product +
                        "?series=" +
                        series.filter((x) => x.product === s.product).indexOf(s)
                      }
                    >
                      <Fruit id={s.product} />
                      {nameOf(s.product, lang)}
                    </Link>
                  </div>
                </td>
                <td>{s.market}</td>
                <td>{l.grade(s.quality)}</td>
                <td>{l.method(s.cultivation)}</td>
                <td>{l.date(latest(s)[0])}</td>
                <td>
                  R$ {l.num(latest(s)[1])}/{l.unit(s.unit)}
                </td>
                <td>
                  <Delta points={s.points} labels={l} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!rows.length && <p>{l.empty}</p>}
    </section>
  )
}
