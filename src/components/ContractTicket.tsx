"use client"
import { useState } from "react"
import { ArrowRight, Pencil } from "lucide-react"
import { precision, readAmount } from "@/lib/barter"
import {
  instruments,
  simulateContract,
  unitQuote,
  type Currency,
  type Instrument,
} from "@/lib/contracts"
import { locale } from "@/lib/locale"
import type { Lang } from "@/lib/market"
import { units, type Unit } from "@/lib/products"
import { UsdtTicker, type useUsdt } from "./Usdt"
import styles from "./TradePreview.module.css"

type Props = {
  lang: Lang
  initialUnit: Unit
  usdt: ReturnType<typeof useUsdt>
  close: () => void
  review: boolean
  setReview: (review: boolean) => void
}

const empty = { quantity: "", lotSize: "", price: "", final: "", premium: "" }
export default function ContractTicket({
  lang,
  initialUnit,
  usdt,
  close,
  review,
  setReview,
}: Props) {
  const { t, code, unit, num } = locale(lang)
  const [instrument, setInstrument] = useState<Instrument>("forward")
  const [long, setLong] = useState(false)
  const [option, setOption] = useState<"call" | "put">("put")
  const [measure, setMeasure] = useState(initialUnit)
  const [currency, setCurrency] = useState<Currency>("BRL")
  const [days, setDays] = useState(90)
  const [values, setValues] = useState(empty)
  const [manual, setManual] = useState(false)
  const [fx, setFx] = useState("")
  const [usdBrl, setUsdBrl] = useState("")
  const usdtBrl = manual ? readAmount(fx, 6) : (usdt.rate?.price ?? null)
  const quote = unitQuote(values.price, { currency, usdBrl, usdtBrl })
  const estimate = simulateContract({
    ...values,
    instrument,
    long,
    unit: measure,
    currency,
    option,
    usdBrl,
    usdtBrl,
  })
  const spot = instrument === "spot",
    swap = instrument === "swap",
    future = instrument === "future",
    options = instrument === "option"
  const names = {
    spot: "Spot",
    forward: t("Termo", "Forward", "Plazo"),
    option: t("Opções", "Options", "Opciones"),
    swap: "Swap",
    future: t("Futuros", "Futures", "Futuros"),
  }
  const help = {
    spot: t(
      "À vista. Confira o valor bruto da mercadoria para entrega imediata.",
      "Spot. Check the gross amount for immediate delivery.",
      "Al contado. Consulta el importe bruto para entrega inmediata.",
    ),
    forward: t(
      "Termo (forward). Compare o preço acordado hoje com o preço à vista no vencimento.",
      "Forward. Compare the price agreed today with spot at expiry.",
      "A plazo (forward). Compara el precio pactado hoy con el precio al contado al vencimiento.",
    ),
    option: t(
      "Opção europeia. Call dá direito de comprar e put de vender no vencimento. O titular paga o prêmio.",
      "European option. A call gives the right to buy and a put to sell at expiry. The holder pays the premium.",
      "Opción europea. Call da derecho a comprar y put a vender al vencimiento. El titular paga la prima.",
    ),
    swap: t(
      "Troca entre preço fixo e média variável do período. Um acerto sobre o volume total.",
      "Exchange a fixed price for the period average. One payment on the total volume.",
      "Intercambio entre precio fijo y media variable del periodo. Un ajuste sobre el volumen total.",
    ),
    future: t(
      "Ajuste acumulado até o vencimento. Informe o tamanho do lote. Margens e fluxos diários ficam fora do cálculo.",
      "Cumulative variation to expiry. Enter the lot size. Excludes margin and daily cash flows.",
      "Ajuste acumulado al vencimiento. Indica el tamaño del lote. Excluye márgenes y flujos diarios.",
    ),
  }
  const positions = swap
    ? [t("Recebo fixo", "Receive fixed", "Recibo fijo"), t("Pago fixo", "Pay fixed", "Pago fijo")]
    : options
      ? [
          t("Vendo opção", "Write option", "Vendo opción"),
          t("Compro opção", "Buy option", "Compro opción"),
        ]
      : [t("Venda", "Sell", "Venta"), t("Compra", "Buy", "Compra")]
  const priceLabel = {
    spot: t("Preço à vista", "Spot price", "Precio al contado"),
    forward: t("Preço a termo", "Forward price", "Precio a plazo"),
    option: t("Exercício (strike)", "Strike price", "Ejercicio (strike)"),
    swap: t("Preço fixo", "Fixed price", "Precio fijo"),
    future: t("Entrada do futuro", "Futures entry", "Entrada del futuro"),
  }[instrument]
  const finalLabel = swap
    ? t("Média variável", "Floating average", "Media variable")
    : future
      ? t("Ajuste final", "Final settlement", "Ajuste final")
      : t("Preço ao vencer", "Spot at expiry", "Precio al vencer")
  const money = (n: number) =>
    n.toLocaleString(code, { minimumFractionDigits: 2, maximumFractionDigits: 6 })
  const qty = (n: number) => n.toLocaleString(code, { maximumFractionDigits: 3 })
  const term = days + t(" dias", " days", " días")
  const fieldUnit = unit(measure)
  const priceUnit = currency + " / " + fieldUnit.replaceAll(" ", "\u00a0")
  const manualLabel = t(
    "Taxa hipotética USDT/BRL",
    "Hypothetical USDT/BRL",
    "Tasa hipotética USDT/BRL",
  )
  function numberField(key: keyof typeof empty, label: string, places = 4) {
    const current = values[key]
    const zero = key === "final" && /^0+([.,]0{1,4})?$/.test(current.trim())
    const invalid = !!current && !zero && !readAmount(current, places)
    return (
      <label>
        {label}
        <input
          autoComplete="off"
          inputMode={places ? "decimal" : "numeric"}
          value={current}
          aria-invalid={invalid}
          onChange={(e) => setValues({ ...values, [key]: e.target.value })}
        />
        {invalid && (
          <small className="down">
            {places
              ? t(
                  "Revise o valor e as casas decimais",
                  "Check value and decimals",
                  "Revisa el valor y los decimales",
                )
              : t("Use um inteiro positivo", "Use a positive integer", "Usa un entero positivo")}
          </small>
        )}
      </label>
    )
  }
  const rate = (
    <div className={styles.rate}>
      {manual ? (
        <p>
          {manualLabel} · R$ {usdtBrl ? money(usdtBrl) : "—"}
        </p>
      ) : (
        <UsdtTicker lang={lang} {...usdt} />
      )}
      {!review && (
        <>
          <label className={styles.manual}>
            <input type="checkbox" checked={manual} onChange={(e) => setManual(e.target.checked)} />
            {t("Usar taxa hipotética", "Use a hypothetical rate", "Usar tasa hipotética")}
          </label>
          {manual && (
            <label>
              {t("R$ por USDT", "BRL per USDT", "R$ por USDT")}
              <input
                inputMode="decimal"
                value={fx}
                autoComplete="off"
                aria-invalid={!!fx && !usdtBrl}
                onChange={(e) => setFx(e.target.value)}
              />
            </label>
          )}
        </>
      )}
    </div>
  )
  const disclaimer = (
    <p className={styles.disclaimer}>
      {t(
        "Cenário hipotético. Sem oferta, listagem ou liquidação real. Câmbio constante, sem custos ou juros.",
        "Hypothetical scenario. No offer, listing or actual settlement. Constant FX, excluding costs and interest.",
        "Escenario hipotético. Sin oferta, cotización en bolsa ni liquidación real. Cambio constante, sin gastos ni intereses.",
      )}
    </p>
  )
  const risk = options && !long && (
    <p className="yellow">
      {option === "call"
        ? t(
            "Vender uma call descoberta pode gerar perdas ilimitadas.",
            "An uncovered short call can generate unlimited losses.",
            "Vender una call descubierta puede generar pérdidas ilimitadas.",
          )
        : t(
            "Ao vender uma put, a perda pode superar o prêmio recebido.",
            "A put writer can lose more than the premium received.",
            "Al vender una put, la pérdida puede superar la prima recibida.",
          )}
    </p>
  )
  if (review)
    return (
      <>
        <div className={styles.contractName}>
          {names[instrument]}
          {options && " · " + option.toUpperCase()} · {positions[Number(long)]} ·{" "}
          {spot ? t("À vista", "Immediate", "Al contado") : term}
        </div>
        {estimate ? (
          <>
            <div className={styles.payoff}>
              <span>
                {spot
                  ? t("Valor bruto", "Gross amount", "Importe bruto")
                  : t("Resultado simulado", "Simulated result", "Resultado simulado")}
              </span>
              <strong className={estimate.result.brl < 0 ? "down" : "up"}>
                R$ {num(estimate.result.brl)}
              </strong>
              <b>≈ {money(estimate.result.usdt)} USDT</b>
            </div>
            <dl className={styles.breakdown}>
              {future && (
                <div>
                  <dt>{t("Contratos × lote", "Contracts × lot", "Contratos × lote")}</dt>
                  <dd>
                    {values.quantity} × {values.lotSize} {fieldUnit}
                  </dd>
                </div>
              )}
              <div>
                <dt>{t("Volume total", "Total volume", "Volumen total")}</dt>
                <dd>
                  {qty(estimate.volume)} × {fieldUnit}
                </dd>
              </div>
              <div>
                <dt>{priceLabel}</dt>
                <dd>
                  R$ {money(estimate.quote.brl)} / {fieldUnit}
                  <br />
                  <small>
                    ≈ {money(estimate.quote.usdt)} USDT / {fieldUnit}
                  </small>
                </dd>
              </div>
              {currency !== "BRL" && (
                <div>
                  <dt>{t("Preço informado", "Input price", "Precio introducido")}</dt>
                  <dd>
                    {values.price} {priceUnit}
                  </dd>
                </div>
              )}
              {currency === "USD" && (
                <div>
                  <dt>USD/BRL · {t("hipótese", "assumed", "hipótesis")}</dt>
                  <dd>R$ {money(Number(usdBrl.replace(",", ".")))}</dd>
                </div>
              )}
              {!spot && (
                <>
                  <div>
                    <dt>{finalLabel}</dt>
                    <dd>
                      R$ {money(estimate.scenario.brl)} / {fieldUnit}
                    </dd>
                  </div>
                  <div>
                    <dt>{t("Valor nocional", "Notional", "Valor nocional")}</dt>
                    <dd>R$ {num(estimate.notional.brl)}</dd>
                  </div>
                </>
              )}
              {options && (
                <>
                  <div>
                    <dt>
                      {long
                        ? t("Prêmio pago", "Premium paid", "Prima pagada")
                        : t("Prêmio recebido", "Premium received", "Prima recibida")}
                    </dt>
                    <dd>R$ {num(estimate.totalPremium.brl)}</dd>
                  </div>
                  <div>
                    <dt>
                      {t(
                        "Valor intrínseco total",
                        "Total intrinsic value",
                        "Valor intrínseco total",
                      )}
                    </dt>
                    <dd>R$ {num(estimate.exerciseValue.brl)}</dd>
                  </div>
                </>
              )}
            </dl>
          </>
        ) : (
          <p role="status">
            {t(
              "A taxa USDT/BRL está indisponível ou venceu. Atualize ou edite o cenário.",
              "USDT/BRL is unavailable or expired. Refresh or edit the scenario.",
              "USDT/BRL no está disponible o venció. Actualiza o edita el escenario.",
            )}
          </p>
        )}
        {rate}
        {risk}
        {disclaimer}
        <button className={styles.primary} onClick={close}>
          {t("Concluir simulação", "Finish simulation", "Finalizar simulación")}
        </button>
        <button className={styles.secondary} onClick={() => setReview(false)}>
          <Pencil size={15} />
          {t("Editar cenário", "Edit scenario", "Editar escenario")}
        </button>
      </>
    )
  return (
    <>
      <div
        className={styles.instruments}
        role="group"
        aria-label={t("Instrumento", "Instrument", "Instrumento")}
      >
        {instruments.map((key) => (
          <button
            key={key}
            aria-pressed={key === instrument}
            onClick={() => {
              if (key === instrument) return
              setInstrument(key)
              setLong(key === "option")
              setValues(empty)
            }}
          >
            {names[key]}
          </button>
        ))}
      </div>
      <p className={styles.explain}>{help[instrument]}</p>
      <div className={styles.sides}>
        {positions.map((label, i) => (
          <button key={label} aria-pressed={i === Number(long)} onClick={() => setLong(i === 1)}>
            {label}
          </button>
        ))}
      </div>
      {risk}
      <div className={styles.fields}>
        <label>
          {t("Unidade", "Unit", "Unidad")}
          <select
            value={measure}
            onChange={(e) => {
              setMeasure(e.target.value as Unit)
              setValues(empty)
            }}
          >
            {units.map((u) => (
              <option key={u} value={u}>
                {unit(u)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("Moeda dos preços", "Input currency", "Precios en")}
          <select
            value={currency}
            onChange={(e) => {
              setCurrency(e.target.value as Currency)
              setValues({ ...values, price: "", final: "", premium: "" })
            }}
          >
            {["BRL", "USDT", "USD"].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        {currency === "USD" && (
          <label className={styles.wide}>
            {t(
              "USD/BRL hipotético (R$ por dólar)",
              "Hypothetical USD/BRL (BRL per dollar)",
              "USD/BRL hipotético (R$ por dólar)",
            )}
            <input
              inputMode="decimal"
              autoComplete="off"
              value={usdBrl}
              aria-invalid={!!usdBrl && !readAmount(usdBrl, 6)}
              onChange={(e) => setUsdBrl(e.target.value)}
            />
          </label>
        )}
        {numberField(
          "quantity",
          future
            ? t("Nº de contratos", "Contract count", "N.º de contratos")
            : t("Quantidade", "Quantity", "Cantidad") + " · " + fieldUnit,
          future ? 0 : precision(measure),
        )}
        {!spot && (
          <label>
            {t("Vencimento", "Expiry", "Vencimiento")}
            <select value={days} onChange={(e) => setDays(Number(e.target.value))}>
              {[30, 60, 90, 180, 365].map((d) => (
                <option key={d} value={d}>
                  {d}
                  {t(" dias", " days", " días")}
                </option>
              ))}
            </select>
          </label>
        )}
        {future &&
          numberField(
            "lotSize",
            t("Lote por contrato", "Lot per contract", "Lote por contrato") + " · " + fieldUnit,
            precision(measure),
          )}
        {options && (
          <label>
            {t("Tipo de opção", "Option type", "Tipo de opción")}
            <select value={option} onChange={(e) => setOption(e.target.value as "put" | "call")}>
              <option value="put">{t("Put · Venda", "Put · Sell", "Put · Venta")}</option>
              <option value="call">{t("Call · Compra", "Call · Buy", "Call · Compra")}</option>
            </select>
          </label>
        )}
        {options && numberField("premium", t("Prêmio", "Premium", "Prima") + " · " + priceUnit)}
        {numberField("price", priceLabel + " · " + priceUnit)}
        {!spot && numberField("final", finalLabel + " · " + priceUnit)}
      </div>
      {rate}
      {quote && (
        <output className={styles.quote}>
          <span>{priceLabel}</span>
          <strong>
            R$ {money(quote.brl)} / {fieldUnit}
          </strong>
          <span>
            ≈ {money(quote.usdt)} USDT / {fieldUnit}
          </span>
        </output>
      )}
      {!usdtBrl && !usdt.busy && (
        <p>
          {t(
            "Informe uma taxa hipotética ou atualize USDT/BRL para simular.",
            "Enter a hypothetical rate or refresh USDT/BRL to simulate.",
            "Indica una tasa hipotética o actualiza USDT/BRL para simular.",
          )}
        </p>
      )}
      {usdtBrl &&
        values.price &&
        values.quantity &&
        (spot || values.final) &&
        (!options || values.premium) &&
        (!future || values.lotSize) &&
        !estimate && (
          <p className="down">
            {t(
              "Revise os valores, a precisão e o câmbio.",
              "Check amounts, precision and FX rates.",
              "Revisa los valores, la precisión y el cambio.",
            )}
          </p>
        )}
      <button className={styles.primary} disabled={!estimate} onClick={() => setReview(true)}>
        {t("Simular contrato", "Simulate contract", "Simular contrato")} <ArrowRight size={18} />
      </button>
      {disclaimer}
    </>
  )
}
