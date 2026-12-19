"use client"
import Reference from "./Reference"
import Regional from "./Regional"
import { useState, useEffect, useMemo } from "react"
import { useSearchParams } from "next/navigation"
import Link from "next/link"
import dynamic from "next/dynamic"
import {
  Globe,
  ChevronDown,
  Search,
  Calculator,
  LayoutGrid,
  Star,
  ChartCandlestick,
  ChartSpline,
  TableProperties,
  ArrowRightLeft,
  ShieldCheck,
  Info,
  Database,
  Menu,
} from "lucide-react"
import {
  ids,
  languages,
  nameOf,
  type Product,
  type Series,
  type IndexEntry,
  type Lang,
  type Point,
} from "@/lib/market"
import { locale } from "@/lib/locale"
import { Screener, Watch, Picker } from "./Catalog"
import { Compare, Details } from "./Analysis"
import QuoteChart from "./QuoteChart"
import Admin from "./Admin"
import Chart from "./Chart"
import { Fruit } from "./Basics"
import { useUsdt, UsdtTicker } from "./Usdt"
import Barter from "./Barter"
import TradePreview, { TradeButton } from "./TradePreview"

const PaperTrader = dynamic(() => import("./paper/PaperTrader"), { ssr: false })

const defaults: Product[] = [
  "tomate",
  "cenoura",
  "batata",
  "manga",
  "uva-italia",
  "morango",
  "abacaxi",
  "laranja-pera",
]
const storageKey = "agroderi.watch.v1"
type Props = { product: Product; series: Series[]; lang: Lang; demo: boolean; index: IndexEntry[] }
export default function Terminal({ product, series, lang, demo, index }: Props) {
  const l = locale(lang),
    { t } = l
  const [view, setView] = useState(0),
    [modal, setModal] = useState(""),
    [menu, setMenu] = useState("")
  const usdt = useUsdt()
  const [watch, setWatch] = useState(defaults)
  const params = useSearchParams()
  const selected = Number(params.get("series"))
  const preview = params.get("preview")
  function switchPreview() {
    const url = new URL(window.location.href)
    url.searchParams.set("preview", preview === "trade" ? "contracts" : "trade")
    const state = window.history.state?.tradePreview ? { tradePreview: true } : null
    window.history.replaceState(state, "", url)
  }
  function openPreview(mode: "contracts" | "trader") {
    const url = new URL(window.location.href)
    url.searchParams.set("preview", mode)
    window.history.pushState({ tradePreview: true }, "", url)
  }
  function closePreview() {
    if (window.history.state?.tradePreview) {
      window.history.back()
      return
    }
    // A shared preview URL may be the first page in this tab.
    const url = new URL(window.location.href)
    url.searchParams.delete("preview")
    window.history.replaceState(null, "", url)
  }
  function select(n: number) {
    window.history.pushState(null, "", "?series=" + n)
  }
  const options = series.filter((x) => x.product === product)
  const s = options[selected] ?? options[0]
  const idx = useMemo(() => index.map(({ day, value }): Point => [day, value]), [index])
  const last = index.at(-1)
  const nav = [
    ["Terminal", ChartCandlestick],
    ["Screener", TableProperties],
    [l.compare, ArrowRightLeft],
    [l.akin, ChartSpline],
    ["Barter", Calculator],
  ] as const
  useEffect(() => {
    try {
      const list = JSON.parse(localStorage.getItem(storageKey) || "null")
      if (Array.isArray(list)) setWatch(list.filter((id) => ids.includes(id)))
    } catch {}
    function shortcut(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        if (!document.querySelector("dialog[open]")) setModal("search")
      }
      if (e.key === "Escape") setMenu("")
    }
    window.addEventListener("keydown", shortcut)
    return () => window.removeEventListener("keydown", shortcut)
  }, [])
  function toggle(id: Product) {
    const next = watch.includes(id) ? watch.filter((x) => x !== id) : [...watch, id]
    setWatch(next)
    try {
      localStorage.setItem(storageKey, JSON.stringify(next))
    } catch {}
  }
  function go(n: number) {
    setView(n)
    setMenu("")
    window.scrollTo(0, 0)
  }
  const open = () => setModal("search")
  return (
    <>
      <header>
        <div className="top">
          <button className="brand" onClick={() => go(0)}>
            <span className="logo" />
            <span>
              AgroDeri <b>Markets</b>
              <small>
                Powered by <strong>AKIN</strong>
              </small>
            </span>
          </button>
          <nav>
            {nav.map(([label, Icon], i) => (
              <button
                key={i}
                className={i === view ? "active" : ""}
                aria-current={i === view ? "page" : undefined}
                onClick={() => go(i)}
              >
                <Icon size={17} />
                {i === 0 ? (
                  <>
                    <span className="wide-label">{label}</span>
                    <span className="phone-label">{t("Gráfico", "Chart", "Gráfico")}</span>
                  </>
                ) : (
                  label
                )}
              </button>
            ))}
          </nav>
          <div className="actions">
            <button className="search" onClick={open} aria-label={l.search}>
              <Search size={16} />
              <span>{l.search}</span>
              <kbd>⌘ K</kbd>
            </button>
            <div className="relative">
              <button
                onClick={() => setMenu(menu === "lang" ? "" : "lang")}
                aria-expanded={menu === "lang"}
              >
                <Globe size={17} />
                {lang.toUpperCase()}
                <ChevronDown size={13} />
              </button>
              {menu === "lang" && (
                <div className="popover right-0">
                  {languages.map((v, i) => (
                    <Link key={v} href={"/" + v + "/" + product}>
                      {["Português", "English", "Español"][i]}
                    </Link>
                  ))}
                </div>
              )}
            </div>
            <div className="relative">
              <button aria-label="Menu" onClick={() => setMenu(menu === "user" ? "" : "user")}>
                <Menu size={21} />
              </button>
              {menu === "user" && (
                <div className="popover right-0">
                  <button onClick={() => go(5)}>
                    <ShieldCheck size={16} />
                    {l.admin}
                  </button>
                  <a href="/api/v1/quotes">
                    <Database size={16} />
                    API
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>
      <main>
        <div className="market-tools">
          <button className="open-catalog" onClick={open}>
            <LayoutGrid size={17} />
            {l.catalog}
            <ChevronDown size={14} />
          </button>
          <UsdtTicker lang={lang} {...usdt} />
          <span className={"badge " + (demo ? "demo" : "")}>
            <Info size={14} />
            {demo
              ? l.demo
              : t(
                  "Cotações agrícolas validadas",
                  "Reviewed farm quotes",
                  "Cotizaciones agrícolas validadas",
                )}
          </span>
        </div>
        <div className="workspace">
          <div className="stack">
            {view === 0 && s && (
              <div className="desk-launch">
                <TradeButton lang={lang} open={openPreview} />
              </div>
            )}
            {view === 0 && (
              <Reference
                key={selected + ":" + params.has("series")}
                historical={params.has("series")}
                s={s}
                product={product}
                lang={lang}
                rate={usdt.rate}
                preview={preview}
                open={() => openPreview("trader")}
              />
            )}
            {view === 0 &&
              (s ? (
                <QuoteChart
                  key={selected}
                  options={options}
                  select={select}
                  s={s}
                  lang={lang}
                  favorite={watch.includes(product)}
                  toggle={() => toggle(product)}
                  search={open}
                  preview={openPreview}
                  demo={demo}
                />
              ) : (
                <section className="panel padded">
                  <div className="flex items-center gap-3">
                    <Fruit id={product} size={40} />
                    <h1>{nameOf(product, lang)}</h1>
                    <button
                      className={watch.includes(product) ? "yellow" : ""}
                      aria-label={l.watch}
                      aria-pressed={watch.includes(product)}
                      onClick={() => toggle(product)}
                    >
                      <Star size={19} fill={watch.includes(product) ? "currentColor" : "none"} />
                    </button>
                  </div>
                  <p className="mt-2">
                    {l.empty}.{" "}
                    {t(
                      "Você pode simular com seus próprios valores.",
                      "You can use your own values to simulate.",
                      "Puedes simular con tus propios valores.",
                    )}
                  </p>
                  <div className="mt-4">
                    <TradeButton lang={lang} open={openPreview} />
                  </div>
                </section>
              ))}
            {(view === 0 || view === 2) && <Regional key={product} product={product} lang={lang} />}
            {view === 1 && (
              <Screener
                choose={() => go(0)}
                lang={lang}
                series={series}
                watch={watch}
                toggle={toggle}
              />
            )}
            {view === 2 && (s ? <Compare lang={lang} s={s} series={series} /> : <p>{l.empty}</p>)}
            {view === 3 && (
              <section className="panel padded">
                <h2>{l.akin}</h2>
                {last ? (
                  <>
                    <p>
                      {l.date(last.day)} · {l.num(last.value)} ·{" "}
                      <a href={last.url}>{last.methodology} ↗</a>
                    </p>
                    <Chart points={idx} lang={lang} style="line" average={false} />
                  </>
                ) : (
                  <p className="my-5">
                    {t(
                      "Aguardando a publicação da série oficial e da metodologia do Índice Akin.",
                      "Awaiting the official Akin Index series and methodology.",
                      "Pendiente de publicación de la serie oficial y la metodología del Índice Akin.",
                    )}
                  </p>
                )}
                <a className="up" href="/api/v1/akin">
                  API
                </a>
              </section>
            )}
            {(view === 4 || (!s && view === 0)) && (
              <Barter lang={lang} product={product} rate={usdt.rate} />
            )}
            {view === 5 && <Admin lang={lang} />}
          </div>
          <aside className="stack">
            <Watch
              choose={() => go(0)}
              lang={lang}
              series={series}
              product={product}
              watch={watch}
              manage={() => setModal("edit")}
              screen={() => go(1)}
            />
            {s && view !== 4 && <Details s={s} lang={lang} />}
          </aside>
        </div>
        <footer>
          <span>AgroDeri Markets · Powered by AKIN</span>
          <a href="https://www.tradingview.com/">
            TradingView Lightweight Charts™ Copyright (с) 2025 TradingView, Inc.
          </a>
          <button onClick={() => go(5)}>
            <ShieldCheck size={14} />
            {l.admin}
          </button>
        </footer>
      </main>
      {preview === "trader" && <PaperTrader product={product} lang={lang} close={closePreview} />}
      {(preview === "trade" || preview === "contracts") && (
        <TradePreview
          key={selected + preview}
          contracts={preview === "contracts"}
          switchPreview={switchPreview}
          lang={lang}
          product={product}
          series={s}
          usdt={usdt}
          close={closePreview}
          barter={() => {
            closePreview()
            go(4)
          }}
        />
      )}
      {modal && (
        <Picker
          series={series}
          lang={lang}
          watch={watch}
          toggle={toggle}
          close={(chosen) => {
            setModal("")
            if (chosen) go(0)
          }}
          edit={modal === "edit"}
        />
      )}
    </>
  )
}
