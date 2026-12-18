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
import { categories } from "@/lib/products"
import { Fruit, Spark, Delta } from "./Basics"

type Props = { lang: Lang; series: Series[]; watch: Product[]; toggle: (id: Product) => void }
const normalize = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "")
function matches(id: Product, q: string) {
  const term = normalize(q.trim()).replace(/-/g, " ")
  const category = products[id][3]
  const aliases =
    category === 1 || category === 2
      ? ["hortaliças", "hortalizas", "vegetables"]
      : category === 6
        ? ["carnes", "meat"]
        : []
  return [id, ...products[id].slice(0, 3), ...categories[category], ...aliases].some((v) =>
    normalize(String(v)).replace(/-/g, " ").includes(term),
  )
}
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
    <section className="panel watch" id="watchlist" tabIndex={-1}>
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
                <span className="no-quote">{l.noPrice}</span>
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
  series,
}: Props & { close: (chosen?: boolean) => void; edit: boolean }) {
  const l = locale(lang)
  const ref = useRef<HTMLDialogElement>(null)
  const [q, setQ] = useState("")
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  const [category, setCategory] = useState(-1)
  const quoted = new Set(series.map((s) => s.product))
  const results = ids.filter(
    (id) => matches(id, q) && (category === -1 || products[id][3] === category),
  )

  return (
    <dialog
      className="crop-picker"
      ref={ref}
      onCancel={() => close()}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="padded">
        <div className="flex justify-between mb-4">
          <h2>{edit ? l.watch : l.catalog}</h2>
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
        <div className="picker-filter">
          <select
            aria-label={l.t("Categoria", "Category", "Categoría")}
            value={category}
            onChange={(e) => setCategory(Number(e.target.value))}
          >
            <option value="-1">
              {l.t("Todas as categorias", "All categories", "Todas las categorías")}
            </option>
            {l.categories.map((name, i) => (
              <option key={i} value={i}>
                {name}
              </option>
            ))}
          </select>
          <small>
            {results.length} / {ids.length}
          </small>
        </div>
        <div className="results" key={category + q}>
          {[3, 4, 0, 1, 2, 6, 7, 5, 8].map((i) => {
            const members = results.filter((id) => products[id][3] === i)
            if (!members.length) return null
            return (
              <section key={i}>
                <h3>
                  {l.categories[i]} <span>{members.length}</span>
                </h3>
                <div className="crop-grid">
                  {members.map((id) => (
                    <div key={id}>
                      <Link
                        prefetch={false}
                        href={"/" + lang + "/" + id}
                        onClick={() => close(true)}
                      >
                        <Fruit id={id} />
                        <span>
                          {nameOf(id, lang)}
                          <small>
                            {quoted.has(id)
                              ? l.t("Ver série", "View series", "Ver serie")
                              : l.noPrice}
                          </small>
                        </span>
                      </Link>
                      <button
                        className={watch.includes(id) ? "yellow" : ""}
                        aria-label={l.watch + " · " + nameOf(id, lang)}
                        aria-pressed={watch.includes(id)}
                        onClick={() => toggle(id)}
                      >
                        <Star size={16} fill={watch.includes(id) ? "currentColor" : "none"} />
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            )
          })}
          {!results.length && (
            <p>
              {l.t("Nenhum produto encontrado", "No products found", "No se encontraron productos")}
            </p>
          )}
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
      matches(s.product, q),
  )
  const missing =
    market || method
      ? []
      : ids.filter(
          (id) =>
            (cat === -1 || products[id][3] === cat) &&
            matches(id, q) &&
            !series.some((s) => s.product === id),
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
            ...l.categories,
          ].map((x, i) => (
            <option key={x} value={i - 1}>
              {x}
            </option>
          ))}
        </select>
      </div>
      {rows.length > 0 && (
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
      )}
      {missing.length > 0 && (
        <section className="unquoted">
          <h3>
            {l.t("Produtos sem cotação", "Products without quotes", "Productos sin cotización")} ·{" "}
            {missing.length}
          </h3>
          <div className="crop-grid">
            {missing.map((id) => (
              <Link key={id} href={"/" + lang + "/" + id} onNavigate={choose} prefetch={false}>
                <Fruit id={id} />
                {nameOf(id, lang)}
              </Link>
            ))}
          </div>
        </section>
      )}
      {!rows.length && !missing.length && <p>{l.empty}</p>}
    </section>
  )
}
