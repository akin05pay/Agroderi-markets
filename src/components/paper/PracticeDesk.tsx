import { type Dispatch, useState } from "react"
import { Pause, Play, StepForward, TrendingDown, TrendingUp } from "lucide-react"
import { ids, nameOf, type Product } from "@/lib/market"
import { readAmount } from "@/lib/barter"

import {
  lastTick,
  mark,
  practiceKinds,
  prepare,
  type Action,
  type Market,
  type Paper,
  type Ticket,
} from "@/lib/paper"
import { Fruit } from "../Basics"
import type { Labels } from "./format"
import css from "./paper.module.css"

const cents = (value: string) => Math.round((readAmount(value, 2) ?? 0) * 100)

function TickChart({ market, l }: { market: Market; l: Labels }) {
  const data = market.ticks
  const end = lastTick(market)
  const low = Math.min(...data),
    high = Math.max(...data)
  const span = Math.max(10, high - low)
  const x = (i: number) => 5 + (i * 490) / Math.max(16, data.length - 1)
  const y = (n: number) => 100 - ((n - (low + high) / 2) * 150) / span
  const points = data.map((n, i) => x(i) + "," + y(n)).join(" ")
  const color = end >= market.start ? "#26d79b" : "#ff687f"
  const right = x(data.length - 1)
  return (
    <>
      <svg
        viewBox="0 0 500 200"
        preserveAspectRatio="none"
        className={css.chart}
        role="img"
        aria-label={l.t("Oscilações aleatórias", "Random price moves", "Oscilaciones aleatorias")}
      >
        <defs>
          <linearGradient id="practiceShade" x1="0" y1="0" x2="0" y2="1">
            <stop stopColor={color} stopOpacity=".32" />
            <stop offset="1" stopColor={color} stopOpacity=".01" />
          </linearGradient>
          <pattern id="practiceGrid" width="50" height="40" patternUnits="userSpaceOnUse">
            <path d="M50 0H0V40" stroke="#283643" strokeWidth="1.5" fill="none" />
          </pattern>
        </defs>
        <rect width="500" height="200" fill="url(#practiceGrid)" />
        <polygon points={"5,200 " + points + " " + right + ",200"} fill="url(#practiceShade)" />
        <polyline
          points={points}
          stroke={color}
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
          fill="none"
          strokeLinejoin="round"
        />
        <line x1="0" x2="500" y1={y(end)} y2={y(end)} stroke={color} strokeDasharray="4 5" />
        <circle cx={right} cy={y(end)} r="4" fill={color} />
      </svg>
      <div className={css.range}>
        <span>
          {l.t("Mín.", "Low", "Mín.")} {l.brl(low)}
        </span>
        <span>{data.length} ticks</span>
        <span>
          {l.t("Máx.", "High", "Máx.")} {l.brl(high)}
        </span>
      </div>
    </>
  )
}

type DeskProps = {
  a: Paper
  l: Labels
  product: Product
  pick: (id: Product) => void
  dispatch: Dispatch<Action>
  running: boolean
  toggle: () => void
  advance: () => void
  showPositions: () => void
}
export default function PracticeDesk({
  a,
  l,
  product,
  pick,
  dispatch,
  running,
  toggle,
  advance,
  showPositions,
}: DeskProps) {
  const { lang, t } = l
  const [leverage, setLeverage] = useState<1 | 2 | 5>(1)
  const [kind, setKind] = useState<Ticket["kind"]>("future")
  const [quantity, setQuantity] = useState("1")
  const [lot, setLot] = useState("10")
  const [strike, setStrike] = useState("")
  const [premium, setPremium] = useState("")
  const [put, setPut] = useState(true)
  const [duration, setDuration] = useState<Ticket["duration"]>(60)
  const [opened, setOpened] = useState<number | null>(null)
  const market = a.markets[product]
  const lastPosition = a.positions.find((p) => p.id === opened)
  const current = market ? lastTick(market) : 0

  const volume = readAmount(quantity, 0) ?? 0
  const size = kind === "future" ? (readAmount(lot, 0) ?? 0) : 1
  const option = kind === "option"
  const spot = kind === "spot"
  const exercise = strike === "" ? current : cents(strike)
  const cost =
    Math.max(0, put ? exercise - current : current - exercise) +
    Math.max(1, Math.round(current * 0.01 * Math.sqrt(duration / 60)))
  const ticket: Ticket = {
    leverage,
    kind,
    product,
    quantity: volume,
    lot: size,
    put,
    strike: option ? exercise : current,
    premium: option ? (premium === "" ? cost : cents(premium)) : 1,
    duration,
    buy: true,
  }
  const buy = prepare(a, ticket),
    sell = prepare(a, { ...ticket, buy: false })
  const place = (long: boolean) => {
    dispatch({ type: "open", ticket: { ...ticket, buy: long } })
    setOpened(a.next)
  }
  const unit = l.unit(product)
  const price = option ? ticket.premium : buy?.entry
  const margin = (position: typeof buy) => {
    if (!position) return <small>—</small>
    const extra = position.reserve - a.usdt
    return (
      <>
        <small>
          {t("Margem", "Margin", "Margen")} · {l.tether(position.reserve)}
        </small>
        {extra > 0 && (
          <small>
            {t("Crédito virtual", "Virtual credit", "Crédito virtual")} +{l.tether(extra)}
          </small>
        )}
      </>
    )
  }
  const productPicker = (
    <div className={css.symbol}>
      <Fruit id={product} size={32} />
      <select
        aria-label={t("Ativo de treino", "Practice asset", "Activo de práctica")}
        value={product}
        onChange={(e) => pick(e.target.value as Product)}
      >
        {ids.map((id) => (
          <option key={id} value={id}>
            {nameOf(id, lang)}
          </option>
        ))}
      </select>
    </div>
  )
  if (!market) return null
  return (
    <div className={css.desk}>
      <div className={css.market}>
        <div className={css.flex}>
          {productPicker}
          <div className={css.clock}>
            <button
              onClick={toggle}
              aria-label={
                running
                  ? t("Pausar preços", "Pause prices", "Pausar precios")
                  : t("Retomar preços", "Resume prices", "Reanudar precios")
              }
            >
              {running ? <Pause size={15} /> : <Play size={15} />}{" "}
              {running ? "2s" : t("Pausa", "Paused", "Pausa")}
            </button>
            {!running && (
              <button
                aria-label={t("Avançar um tick", "Next tick", "Avanzar un tick")}
                onClick={advance}
              >
                <StepForward size={18} />
              </button>
            )}
          </div>
        </div>
        <div className={css.last}>
          <strong>{l.brl(current)}</strong> / {unit}
          <b className={current >= market.start ? "up" : "down"}>
            {current > market.start ? "+" : ""}
            {l.num(((current - market.start) / market.start) * 100)}%
          </b>
        </div>
        <div className={css.caption}>
          {t("Preço aleatório", "Random price", "Precio aleatorio")} · {l.tether(current)} / {unit}
        </div>
        <TickChart market={market} l={l} />
        <p>
          {t(
            "Variação desde o início. Pausar congela todos os ativos.",
            "Change since start. Each tick is a practice price move. Pause freezes all assets.",
            "Cambio desde el inicio. Cada tick es un movimiento de práctica. Pausar congela todos los activos.",
          )}
        </p>
      </div>
      <div className={css.ticket}>
        <div className={css.instruments}>
          {practiceKinds.map((k) => (
            <button
              key={k}
              aria-pressed={kind === k}
              onClick={() => {
                setKind(k)
                setStrike("")
                setPremium("")
                setOpened(null)
                setQuantity("1")
              }}
            >
              {l.instrument[k]}
            </button>
          ))}
        </div>
        <div className={css.pair} data-kind={kind}>
          <label>
            {kind === "future"
              ? t("Contratos", "Contracts", "Contratos")
              : t("Quantidade", "Quantity", "Cantidad") + " · " + unit}
            <input
              inputMode="numeric"
              autoComplete="off"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
            />
          </label>
          {!spot && kind !== "perp" && (
            <label>
              {t("Vencimento", "Expiry", "Vencimiento")}
              <select
                value={duration}
                onChange={(e) => setDuration(Number(e.target.value) as Ticket["duration"])}
              >
                {[30, 60, 120].map((d) => (
                  <option key={d} value={d}>
                    {d} ticks
                  </option>
                ))}
              </select>
            </label>
          )}
          {kind === "future" && (
            <label>
              {t("Lote", "Lot", "Lote")} · {unit}
              <input inputMode="numeric" value={lot} onChange={(e) => setLot(e.target.value)} />
            </label>
          )}
          {option && (
            <>
              <label>
                {t("Opção", "Option", "Opción")}
                <select
                  value={put ? "put" : "call"}
                  onChange={(e) => {
                    setPut(e.target.value === "put")
                    setPremium("")
                    setOpened(null)
                  }}
                >
                  <option value="put">Put</option>
                  <option value="call">Call</option>
                </select>
              </label>
              <label>
                Strike · R$
                <input
                  inputMode="decimal"
                  value={strike || (exercise / 100).toFixed(2)}
                  onChange={(e) => setStrike(e.target.value)}
                />
              </label>
              <label>
                {t("Prêmio por unidade", "Unit premium", "Prima por unidad")} · R$
                <input
                  inputMode="decimal"
                  value={premium || (cost / 100).toFixed(2)}
                  onChange={(e) => setPremium(e.target.value)}
                />
              </label>
            </>
          )}
        </div>
        <div className={css.flex}>
          <label>
            {t("Alavancagem", "Leverage", "Apalancamiento")}
            <select
              value={leverage}
              onChange={(e) => setLeverage(Number(e.target.value) as 1 | 2 | 5)}
            >
              {[1, 2, 5].map((n) => (
                <option key={n} value={n}>
                  {n}×
                </option>
              ))}
            </select>
          </label>
        </div>
        {option && (
          <button
            onClick={() => {
              setStrike("")
              setPremium("")
            }}
          >
            {t("Recalcular", "Recalculate", "Recalcular")} ·{" "}
            {t(
              "Compra paga prêmio integral",
              "Buy pays full premium",
              "Compra paga prima completa",
            )}
          </button>
        )}
        {buy && sell && (
          <details className={css.risk}>
            <summary>
              {t(
                "Exposição, custos e cenários",
                "Exposure, costs and scenarios",
                "Exposición, costos y escenarios",
              )}
            </summary>
            <p>
              {t("Valor de referência", "Underlying value", "Valor de referencia")}{" "}
              {l.tether(current * size * volume)} · {t("Taxas", "Fees", "Comisiones")} 0 ·{" "}
              {t("Custo do prêmio", "Premium cost", "Costo de prima")}{" "}
              {l.tether(option ? ticket.premium * volume : 0)}
            </p>
            <p>
              {t("Margem de compra / venda", "Buy / sell margin", "Margen de compra / venta")}{" "}
              {l.tether(buy.reserve)} / {l.tether(sell.reserve)}
            </p>
            <p>
              {t(
                "Resultado compra / venda se encerrar no primeiro tick, sem funding.",
                "Buy / sell P&L on first tick exit, no funding.",
                "Resultado compra / venta al primer tick, sin funding.",
              )}
            </p>
            {[-5, 5].map((delta) => {
              const next = Math.max(1, Math.min(100_000_000, current + delta))
              const result = (pos: NonNullable<typeof buy>) =>
                l.tether(mark({ ...pos, elapsed: 1, sum: next }, next))
              return (
                <p key={delta}>
                  {l.brl(next)} → {result(buy)} / {result(sell)}
                </p>
              )
            })}
          </details>
        )}
        <div className={css.orders}>
          <div className={css.execution}>
            <strong>
              {option ? (put ? "Put" : "Call") : l.instrument[kind]} · {volume * size} × {unit}
            </strong>
            <span role="status">
              {opened !== null && "#" + opened + " · "}
              {a.positions.length}/20 {t("abertas", "open", "abiertas")}
            </span>
            {buy && price ? (
              <div>
                {option ? t("Prêmio", "Premium", "Prima") : t("Entrada", "Entry", "Entrada")} ·{" "}
                {l.brl(price)} ≈ {l.tether(price)}
              </div>
            ) : (
              <div>
                {a.positions.length >= 20
                  ? t("Limite de posições", "Position limit", "Límite de posiciones")
                  : t("Revise os valores", "Check inputs", "Revisa los valores")}
              </div>
            )}
          </div>
          <button disabled={!buy} onClick={() => place(true)}>
            <span>
              <TrendingUp size={17} />
              {t("Comprar", "Buy", "Comprar")}
            </span>
            {margin(buy)}
          </button>
          <button disabled={!sell} onClick={() => place(false)}>
            <span>
              <TrendingDown size={17} />
              {t("Vender", "Sell", "Vender")}
            </span>
            {margin(sell)}
          </button>
        </div>
        {!buy && !sell && (
          <p className="yellow">
            {a.positions.length >= 20
              ? t("Limite de 20 posições.", "20 position limit.", "Límite de 20 posiciones.")
              : t(
                  "Confira o saldo, as quantidades inteiras e os preços.",
                  "Check balance, whole quantities and prices.",
                  "Revisa el saldo, cantidades enteras y precios.",
                )}
          </p>
        )}
        {opened !== null && (
          <button className={css.notice} onClick={showPositions}>
            #{opened} ·{" "}
            {lastPosition
              ? l.tether(mark(lastPosition, current))
              : t("Encerrada", "Closed", "Cerrada")}{" "}
            · {t("Ver posições", "View positions", "Ver posiciones")} →
          </button>
        )}
        <p>
          {
            {
              perp: t(
                "Funding de 0,1% a cada 30 ticks, pago pela compra à venda.",
                "Longs pay shorts 0.1% every 30 ticks.",
                "Compradores pagan 0,1% a vendedores cada 30 ticks.",
              ),
              spot: t(
                "Venda abre posição vendida simulada.",
                "Sell opens a simulated short.",
                "Vender abre una posición corta simulada.",
              ),
              forward: t(
                "O preço de entrada fica fixo até o acerto por diferença.",
                "Entry price is fixed until cash settlement.",
                "El precio de entrada queda fijo hasta el ajuste.",
              ),
              option: t(
                "Resultado se vencer agora, com prêmio e sem valor de tempo.",
                "Payoff at immediate expiry, net of premium. No time value.",
                "Resultado al vencer ahora, descontando la prima y sin valor temporal.",
              ),
              swap: t(
                "Compra paga fixo e recebe a média dos ticks. Venda faz o inverso.",
                "Buy pays fixed and receives the average tick price. Sell reverses it.",
                "Compra paga fijo y recibe el promedio de ticks. Venta hace lo contrario.",
              ),
              future: t(
                "Ajuste acumulado pelo tamanho do lote, sem margem diária.",
                "Cumulative variation by lot size. No daily margin.",
                "Ajuste acumulado por lote, sin margen diario.",
              ),
            }[kind]
          }
        </p>
        <p>
          {t(
            "Os botões mostram a reserva em USDT virtual. O treino limita a perda à reserva. Na negociação real, ela pode ser maior.",
            "Buttons show reserved virtual USDT. Practice losses are capped at the reserve. Real losses can be higher.",
            "Los botones muestran la reserva en USDT virtual. En práctica se limita la pérdida a la reserva. La pérdida real puede ser mayor.",
          )}
        </p>
      </div>
    </div>
  )
}
