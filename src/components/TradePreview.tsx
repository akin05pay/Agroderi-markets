"use client"
import { useEffect, useLayoutEffect, useRef, useState } from "react"
import {
  ArrowRightLeft,
  ArrowRight,
  ChartCandlestick,
  Calculator,
  LockKeyhole,
  Pencil,
  X,
} from "lucide-react"
import { lotEstimate, precision, readAmount } from "@/lib/barter"
import { locale } from "@/lib/locale"
import { nameOf, type Lang, type Product, type Series } from "@/lib/market"
import { planningUnits, units, type Unit } from "@/lib/products"
import { Fruit } from "./Basics"
import { UsdtTicker, type useUsdt } from "./Usdt"
import styles from "./TradePreview.module.css"
import ContractTicket from "./ContractTicket"

export function TradeButton({
  lang,
  open,
}: {
  lang: Lang
  open: (mode: "contracts" | "trader") => void
}) {
  const { t } = locale(lang)
  return (
    <div className={styles.launch}>
      <button className={styles.contracts} aria-haspopup="dialog" onClick={() => open("contracts")}>
        {t("Negociações", "Trading", "Negociaciones")}
        <span>{t("Prévia", "Preview", "Vista previa")}</span>
      </button>
      <button className={styles.trigger} aria-haspopup="dialog" onClick={() => open("trader")}>
        <ChartCandlestick size={17} /> Trader Demo
      </button>
    </div>
  )
}

type Props = {
  lang: Lang
  product: Product
  series?: Series
  usdt: ReturnType<typeof useUsdt>
  close: () => void
  barter: () => void
  contracts: boolean
  switchPreview: () => void
}

export default function TradePreview({
  lang,
  product,
  series,
  usdt,
  close,
  barter,
  contracts,
  switchPreview,
}: Props) {
  const { t, noPrice, close: closeLabel } = locale(lang)
  const dialog = useRef<HTMLDialogElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const [review, setReview] = useState(false)
  const initialUnit = units.find((u) => u === series?.unit) ?? planningUnits[product] ?? "kg"
  useLayoutEffect(() => {
    const sheet = dialog.current!
    sheet.showModal()
    return () => sheet.close()
  }, [])
  useEffect(() => {
    dialog.current?.scrollTo(0, 0)
    heading.current?.focus({ preventScroll: true })
  }, [review])

  return (
    <dialog
      className={styles.sheet}
      ref={dialog}
      aria-labelledby="trade-heading"
      aria-describedby="trade-notice"
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div className={styles.content} data-contracts={contracts}>
        <div className={styles.top}>
          <div>
            <span className={styles.kicker}>
              {contracts
                ? t(
                    "Spot e derivativos · USDT",
                    "Spot & derivatives · USDT",
                    "Spot y derivados · USDT",
                  )
                : t("Prévia de negociações", "Trading preview", "Vista previa de negociaciones")}
            </span>
            <h2 tabIndex={-1} id="trade-heading" ref={heading}>
              {review
                ? t("Resumo da simulação", "Simulation summary", "Resumen de la simulación")
                : contracts
                  ? t("Contratos em reais", "Contracts in BRL", "Contratos en reales")
                  : t("Cotação física · RFQ", "Physical quote · RFQ", "Cotización física · RFQ")}
            </h2>
          </div>
          <button onClick={close} aria-label={closeLabel}>
            <X size={20} />
          </button>
        </div>
        <div className={styles.mode}>
          <p id="trade-notice">
            {t(
              "Simulação local, sem envio de ordens.",
              "Local simulation. No orders sent.",
              "Simulación local sin envío de órdenes.",
            )}
          </p>
          <button onClick={switchPreview}>
            <ArrowRightLeft size={14} />
            {contracts
              ? t("Físico · RFQ", "Physical · RFQ", "Físico · RFQ")
              : t("Contratos", "Contracts", "Contratos")}
          </button>
        </div>
        <div className={styles.product}>
          <Fruit id={product} size={36} />
          <strong>{nameOf(product, lang)}</strong>
          <small>
            {series ? (
              <>
                {t("Referência", "Reference", "Referencia")}
                <br />
                {series.market} · {series.region}
              </>
            ) : (
              noPrice
            )}
          </small>
        </div>
        {contracts ? (
          <ContractTicket
            lang={lang}
            initialUnit={initialUnit}
            usdt={usdt}
            close={close}
            review={review}
            setReview={setReview}
          />
        ) : (
          <RfqForm
            lang={lang}
            initialUnit={initialUnit}
            usdt={usdt}
            close={close}
            review={review}
            setReview={setReview}
            barter={barter}
          />
        )}
      </div>
    </dialog>
  )
}

function RfqForm({
  lang,
  initialUnit,
  usdt,
  close,
  barter,
  review,
  setReview,
}: Pick<Props, "lang" | "usdt" | "close" | "barter"> & {
  initialUnit: Unit
  review: boolean
  setReview: (review: boolean) => void
}) {
  const { t, code, num, unit } = locale(lang)
  const [sale, setSale] = useState(true)
  const [measure, setMeasure] = useState<Unit>(initialUnit)
  const [quantity, setQuantity] = useState("")
  const [price, setPrice] = useState("")
  const [delivery, setDelivery] = useState(0)
  const periods = [
    t("Imediata", "Immediate", "Inmediata"),
    t("Em 30 dias", "In 30 days", "En 30 días"),
    t("Em 60 dias", "In 60 days", "En 60 días"),
    t("Em 90 dias", "In 90 days", "En 90 días"),
  ]
  const decimals = precision(measure)
  const invalidVolume = !!quantity && !readAmount(quantity, decimals)
  const invalidPrice = !!price && !readAmount(price, 2)
  const estimate = lotEstimate(quantity, price, measure)
  const side = sale ? t("Venda", "Sale", "Venta") : t("Compra", "Purchase", "Compra")
  const deliveryLabel = t("Entrega", "Delivery", "Entrega")
  const quantityLabel = t("Quantidade", "Quantity", "Cantidad")
  const priceLabel = t("Preço por", "Price per", "Precio por") + " " + unit(measure)

  return (
    <>
      {review && estimate ? (
        <>
          <dl className={styles.summary}>
            <div>
              <dt>{t("Simulação", "Simulation", "Simulación")}</dt>
              <dd>{side}</dd>
            </div>
            <div>
              <dt>{quantityLabel}</dt>
              <dd>
                {estimate.volume.toLocaleString(code, { maximumFractionDigits: decimals })}{" "}
                {unit(measure)}
              </dd>
            </div>
            <div>
              <dt>{priceLabel}</dt>
              <dd>R$ {num(estimate.amount)}</dd>
            </div>
            <div>
              <dt>{deliveryLabel}</dt>
              <dd>{periods[delivery]}</dd>
            </div>
            <div>
              <dt>
                {sale
                  ? t("Receita bruta", "Gross revenue", "Ingreso bruto")
                  : t("Custo bruto", "Gross cost", "Costo bruto")}
              </dt>
              <dd>R$ {num(estimate.total)}</dd>
            </div>
          </dl>
          <div className={styles.rate}>
            {usdt.rate && (
              <p>
                {t("Equivalente aproximado", "Approximate equivalent", "Equivalente aproximado")}{" "}
                <strong>≈ {num(estimate.total / usdt.rate.price)} USDT</strong>
              </p>
            )}
            <UsdtTicker lang={lang} {...usdt} />
          </div>
          <button className={styles.primary} onClick={close}>
            {t("Concluir simulação", "Finish simulation", "Finalizar simulación")}
          </button>
          <button className={styles.secondary} onClick={() => setReview(false)}>
            <Pencil size={16} />
            {t("Editar valores", "Edit values", "Editar valores")}
          </button>
        </>
      ) : (
        <>
          <div
            className={styles.sides}
            role="group"
            aria-label={t("Tipo de simulação", "Simulation type", "Tipo de simulación")}
          >
            <button aria-pressed={sale} onClick={() => setSale(true)}>
              {t("Quero vender", "I want to sell", "Quiero vender")}
            </button>
            <button aria-pressed={!sale} onClick={() => setSale(false)}>
              {t("Quero comprar", "I want to buy", "Quiero comprar")}
            </button>
          </div>
          <div className={styles.fields}>
            <label>
              {quantityLabel}
              <input
                autoComplete="off"
                inputMode={decimals ? "decimal" : "numeric"}
                maxLength={14}
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                aria-invalid={invalidVolume}
              />
            </label>
            <label>
              {t("Unidade", "Unit", "Unidad")}
              <select
                value={measure}
                onChange={(e) => {
                  setMeasure(e.target.value as Unit)
                  setPrice("")
                  setQuantity("")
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
              {priceLabel} (R$)
              <input
                inputMode="decimal"
                autoComplete="off"
                maxLength={13}
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                aria-invalid={invalidPrice}
              />
            </label>
            <label>
              {deliveryLabel}
              <select value={delivery} onChange={(e) => setDelivery(Number(e.target.value))}>
                {periods.map((p, i) => (
                  <option key={p} value={i}>
                    {p}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div aria-live="polite">
            {invalidVolume && (
              <p className="down">
                {decimals
                  ? t(
                      "Informe uma quantidade positiva com até 3 casas decimais.",
                      "Enter a positive quantity with up to 3 decimal places.",
                      "Indica una cantidad positiva con hasta 3 decimales.",
                    )
                  : t(
                      "Use uma quantidade inteira positiva.",
                      "Enter a positive whole quantity.",
                      "Usa una cantidad entera positiva.",
                    )}
              </p>
            )}
            {invalidPrice && (
              <p className="down">
                {t(
                  "Use um preço positivo com até 2 casas decimais.",
                  "Enter a positive price with up to 2 decimal places.",
                  "Usa un precio positivo con hasta 2 decimales.",
                )}
              </p>
            )}
            {!invalidVolume && !invalidPrice && quantity && price && !estimate && (
              <p className="down">
                {t(
                  "O total está fora do intervalo de cálculo.",
                  "Total is outside the calculation range.",
                  "El total está fuera del intervalo de cálculo.",
                )}
              </p>
            )}
          </div>
          <button className={styles.primary} disabled={!estimate} onClick={() => setReview(true)}>
            {t("Revisar simulação", "Review simulation", "Revisar simulación")}{" "}
            <ArrowRight size={18} />
          </button>
          <button className={styles.secondary} onClick={barter}>
            <Calculator size={16} />
            {t(
              "Simular barter e proteção",
              "Simulate barter and hedging",
              "Simular canje y cobertura",
            )}
          </button>
        </>
      )}
      <div className={styles.next}>
        <LockKeyhole size={16} />
        <div>
          <strong>{t("Em desenvolvimento", "In development", "En desarrollo")}</strong>
          <p>
            {t(
              "Troca de propostas, revisão das condições e confirmação pelo comprador e pelo vendedor.",
              "Exchange proposals, review terms and confirm with both the buyer and seller.",
              "Intercambio de propuestas, revisión de condiciones y confirmación de ambas partes.",
            )}
          </p>
        </div>
      </div>
    </>
  )
}
