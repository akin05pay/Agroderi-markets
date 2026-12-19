"use client"
import { useEffect, useEffectEvent, useLayoutEffect, useReducer, useRef, useState } from "react"
import { X, ArrowUpRight, ChartCandlestick, Wallet, History, Layers } from "lucide-react"
import { nameOf, type Lang, type Product } from "@/lib/market"
import {
  demo,
  quote,
  mark,
  lastTick,
  movements,
  paperReducer,
  paperKey,
  restorePaper,
  type Position,
} from "@/lib/paper"
import { locale } from "@/lib/locale"
import { labels } from "./format"

import PracticeDesk from "./PracticeDesk"
import css from "./paper.module.css"

function load() {
  try {
    return restorePaper(sessionStorage.getItem(paperKey))
  } catch {
    return null
  }
}
export default function PaperTrader({
  lang,
  product,
  close,
}: {
  lang: Lang
  product: Product
  close: () => void
}) {
  const [a, dispatch] = useReducer(paperReducer, product, (id) => demo(id, load()))
  const [active, setActive] = useState(product)
  const [tab, setTab] = useState(0)
  const [running, setRunning] = useState(true)
  const [storageFailed, setStorageFailed] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const l = labels(lang, a)
  const { t } = l
  const tabs = [
    [t("Operar", "Trade", "Operar"), ChartCandlestick],
    [t("Carteira", "Wallet", "Cartera"), Wallet],
    [t("Posições", "Positions", "Posiciones"), Layers],
    [t("Histórico", "History", "Historial"), History],
  ] as const
  const tick = () => {
    if (a && !document.hidden) dispatch({ type: "tick", moves: movements(a, active) })
  }
  const pulse = useEffectEvent(tick)
  const ticking = running && Boolean(a?.markets[active] || a?.positions.length)
  useEffect(() => {
    if (!ticking) return
    const id = setInterval(() => pulse(), 2000)
    return () => clearInterval(id)
  }, [ticking])
  useLayoutEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])
  useEffect(() => {
    try {
      if (a) sessionStorage.setItem(paperKey, JSON.stringify(a))
      else sessionStorage.removeItem(paperKey)
    } catch {
      setStorageFailed(true)
    }
  }, [a])
  const positions = a?.positions ?? []
  const current = (p: Position) => lastTick(a!.markets[p.product]!)
  const reserved =
    positions.reduce((sum, p) => sum + p.reserve, 0) +
    (a?.forwards ?? []).reduce((sum, p) => sum + (p.state === "closed" ? 0 : p.reserve), 0)
  const pending = positions.reduce((sum, p) => sum + mark(p, current(p)), 0)
  const description = (p: Position) =>
    "#" +
    p.id +
    " · " +
    l.instrument[p.kind] +
    (p.kind === "option" ? (p.put ? " Put" : " Call") : "") +
    " · " +
    l.side(p.buy) +
    " · " +
    (p.leverage ?? 1) +
    "×"
  const go = (i: number) => {
    setTab(i)
    dialog.current?.scrollTo(0, 0)
  }
  return (
    <dialog
      ref={dialog}
      className={css.trader}
      aria-labelledby="trader-title"
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div className={css.body}>
        <div className={css.header}>
          <span className="logo" />
          <h2 id="trader-title">
            Trader <em>Demo</em>
          </h2>
          <button onClick={close} aria-label={locale(lang).close}>
            <X size={21} />
          </button>
        </div>
        <div className={css.banner}>
          {t(
            "TREINO · Preços aleatórios e saldos virtuais. Sem dinheiro real.",
            "PRACTICE · Random prices and virtual balances. No real funds.",
            "PRÁCTICA · Precios aleatorios y saldos virtuales. Sin dinero real.",
          )}
        </div>
        {a && (
          <div className={css.stats}>
            <div>
              {t("Livre", "Available", "Disponible")}
              <strong>{l.tether(a.usdt)}</strong>
            </div>
            <div>
              {t("Reservado", "Reserved", "Reservado")}
              <strong>{l.tether(reserved)}</strong>
            </div>
            <div>
              {t("Em aberto", "Open P&L", "Sin realizar")}
              <strong className={pending < 0 ? "down" : "up"}>{l.tether(pending)}</strong>
            </div>
            <div>
              {t("Realizado", "Realized", "Realizado")}
              <strong className={a.realized < 0 ? "down" : "up"}>{l.tether(a.realized)}</strong>
            </div>
          </div>
        )}
        <div className={css.tabs}>
          {tabs.map(([title, Icon], i) => (
            <button key={i} onClick={() => go(i)} aria-pressed={tab === i} disabled={!a && i !== 1}>
              <Icon size={17} />
              {title}
              {i === 2 ? " (" + positions.length + ")" : ""}
            </button>
          ))}
        </div>
        {tab === 1 && (
          <div className={css.book}>
            <p>
              {t(
                "Créditos virtuais automáticos",
                "Automatic virtual credits",
                "Créditos virtuales automáticos",
              )}{" "}
              · {l.tether(a?.credits ?? 0)}
            </p>
            <button
              onClick={() => {
                if (confirm(t("Apagar treino?", "Reset practice?", "¿Borrar práctica?"))) {
                  dispatch({ type: "restart", account: demo(active) })
                  setRunning(true)
                  go(0)
                }
              }}
            >
              {t("Reiniciar treino", "Reset practice", "Reiniciar práctica")}
            </button>
          </div>
        )}
        {tab === 0 && a && (
          <PracticeDesk
            key={active}
            a={a}
            product={active}
            pick={(id) => {
              dispatch({ type: "market", product: id, market: demo(id).markets[id]! })
              setActive(id)
            }}
            dispatch={dispatch}
            l={l}
            running={running}
            toggle={() => setRunning(!running)}
            advance={tick}
            showPositions={() => go(2)}
          />
        )}
        {tab === 2 && a && (
          <div className={css.book}>
            {!positions.length && (
              <p>
                {t(
                  "Sem posições abertas. Consulte os encerramentos no histórico.",
                  "No open positions. Check history for closed trades.",
                  "Sin posiciones abiertas. Consulta los cierres en el historial.",
                )}
              </p>
            )}
            {positions.map((p) => {
              const price = current(p),
                result = mark(p, price)
              return (
                <div key={p.id} className={css.position}>
                  <div className={css.flex}>
                    <button
                      onClick={() => {
                        setActive(p.product)
                        go(0)
                      }}
                    >
                      {nameOf(p.product, lang)} <ArrowUpRight size={16} />
                    </button>
                    <b className={result < 0 ? "down" : "up"}>
                      {l.brl(result)} · {l.tether(result)}
                    </b>
                  </div>
                  <p>
                    {description(p)} · {p.quantity} × {p.kind === "future" ? p.lot + " × " : ""}
                    {l.unit(p.product)}
                  </p>
                  <p>
                    {t("Entrada", "Entry", "Entrada")}{" "}
                    {l.brl(p.kind === "option" ? p.premium : p.entry)} → {l.brl(quote(p, price))} ·{" "}
                    {t("Reserva", "Reserve", "Reserva")} {l.tether(p.reserve)}
                  </p>
                  {p.kind === "option" && (
                    <p>
                      Strike {l.brl(p.strike)} · {t("Prêmio", "Premium", "Prima")}{" "}
                      {l.brl(p.premium)}
                    </p>
                  )}
                  {p.kind === "swap" && (
                    <p>
                      {t("Média", "Average", "Media")}{" "}
                      {l.brl(p.elapsed ? p.sum / p.elapsed : p.entry)}
                    </p>
                  )}
                  <div className={css.flex}>
                    <small>
                      {p.kind === "perp"
                        ? "Funding " + l.brl(-(p.funding ?? 0))
                        : p.kind === "spot"
                          ? "Spot"
                          : p.duration - p.elapsed + " ticks"}
                    </small>
                    <button onClick={() => dispatch({ type: "close", id: p.id })}>
                      {p.kind === "spot" && p.buy
                        ? t("Vender lote", "Sell lot", "Vender lote")
                        : p.kind === "option"
                          ? t(
                              "Antecipar vencimento",
                              "Settle at intrinsic",
                              "Anticipar vencimiento",
                            )
                          : t("Encerrar posição", "Close position", "Cerrar posición")}{" "}
                      #{p.id}
                    </button>
                  </div>
                </div>
              )
            })}
            <button onClick={() => go(0)}>
              {t("Voltar ao gráfico", "Back to chart", "Volver al gráfico")}
            </button>
          </div>
        )}
        {tab === 3 && a && (
          <div className={css.book}>
            <h3>{t("Últimos encerramentos", "Recent closes", "Últimos cierres")}</h3>
            {!a.history.length && (
              <p>
                {t(
                  "Nenhuma posição encerrada.",
                  "No closed positions.",
                  "Sin posiciones cerradas.",
                )}
              </p>
            )}
            {a.history.map(({ position: p, reason, pnl, exit }) => (
              <div className={css.position} key={p.id}>
                <div className={css.flex}>
                  <b>{nameOf(p.product, lang)}</b>
                  <b className={pnl < 0 ? "down" : "up"}>
                    {l.brl(pnl)} · {l.tether(pnl)}
                  </b>
                </div>
                <p>
                  {description(p)} · {l.reason[reason]}{" "}
                  {p.kind === "perp" && " · Funding " + l.brl(-(p.funding ?? 0))}
                </p>
                <p>
                  {p.quantity * p.lot} × {l.unit(p.product)} ·{" "}
                  {l.brl(p.kind === "option" ? p.premium : p.entry)} → {l.brl(exit)}
                </p>
                {p.kind === "option" && (
                  <p>
                    Strike {l.brl(p.strike)} · {t("Prêmio", "Premium", "Prima")} {l.brl(p.premium)}
                  </p>
                )}
                {p.kind === "swap" && (
                  <p>
                    {t("Média", "Average", "Media")}{" "}
                    {l.brl(p.elapsed ? p.sum / p.elapsed : p.entry)}
                  </p>
                )}
              </div>
            ))}
            <h3>{t("Movimentações virtuais", "Virtual transfers", "Movimientos virtuales")}</h3>
            {a.transfers.map(({ amount, source }, i) => (
              <div key={i} className={css.flex}>
                <span>
                  {source === "AGD"
                    ? "BRL → AGD"
                    : source === "USDT"
                      ? "AGD → USDT"
                      : l.channel(source)}
                </span>
                <b>
                  {source === "AGD"
                    ? l.agd(amount)
                    : source === "USDT"
                      ? l.tether(amount)
                      : l.brl(amount)}
                </b>
              </div>
            ))}
          </div>
        )}
        <div className={css.foot}>
          {a && (
            <span>
              1 USDT ≈ R$ {l.currency(a.usdtRate)} · {t("hipótese", "assumed", "hipótesis")} ·{" "}
            </span>
          )}
          {storageFailed
            ? t(
                "Armazenamento indisponível. Fechar descarta o treino.",
                "Storage unavailable. Closing discards practice.",
                "Almacenamiento no disponible. Cerrar descarta la práctica.",
              )
            : t(
                "Treino salvo nesta aba. Os preços pausam ao sair do simulador ou ocultar a aba.",
                "Practice saved in this tab. Prices pause when you exit or hide the tab.",
                "Práctica guardada en esta pestaña. Los precios se pausan al salir u ocultarla.",
              )}
        </div>
      </div>
    </dialog>
  )
}
