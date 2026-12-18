"use client"
import { useState } from "react"
import { Calculator, ChevronDown, Info } from "lucide-react"
import { balances, barter, precision, readAmount } from "@/lib/barter"
import { planningUnits, units, type Unit } from "@/lib/products"
import type { UsdtRate } from "@/lib/usdt"
import { ids, nameOf, type Product, type Lang } from "@/lib/market"
import { locale } from "@/lib/locale"
import { Fruit } from "./Basics"

export default function Barter({
  lang,
  product,
  rate,
}: {
  lang: Lang
  product: Product
  rate: UsdtRate | null
}) {
  const { t, code, unit, num } = locale(lang)
  const [crop, setCrop] = useState(product)
  const [measure, setMeasure] = useState<Unit>(planningUnits[crop] ?? "kg")
  const [cost, setCost] = useState("")
  const [currency, setCurrency] = useState("BRL")
  const [price, setPrice] = useState("")
  const [volume, setVolume] = useState("")
  const [drop, setDrop] = useState(10)
  const [fixedPercent, setFixedPercent] = useState(0)
  const [manual, setManual] = useState(false)
  const [fx, setFx] = useState("")
  function changeUnit(next: Unit) {
    setFixedPercent(0)
    setMeasure(next)
    setPrice("")
    setVolume("")
  }
  const decimals = precision(measure)
  const spending = readAmount(cost, 2)
  const net = readAmount(price, 4)
  const harvest = readAmount(volume, decimals)
  const exchange = currency === "BRL" ? 1 : manual ? readAmount(fx, 6) : rate?.price
  const brl = spending && exchange ? spending * exchange : null
  const result =
    brl && net && (!volume || harvest)
      ? barter(brl, net, measure, drop, harvest ?? undefined)
      : null
  const hedge =
    brl && net && harvest ? balances(brl, net, measure, drop, harvest, fixedPercent) : null
  const balanceText = (n: number) =>
    (n < 0 ? t("Faltam", "Shortfall", "Faltan") : t("Restam", "Remaining", "Quedan")) +
    " R$ " +
    num(Math.abs(n))
  const invalid = Boolean(
    (cost && !spending) ||
    (price && !net) ||
    (volume && !harvest) ||
    (currency === "USDT" && manual && fx && !exchange),
  )
  const qty = (amount: number) =>
    amount.toLocaleString(code, { maximumFractionDigits: decimals }) + " × " + unit(measure)
  const selectedRate = exchange?.toLocaleString(code, {
    minimumFractionDigits: 4,
    maximumFractionDigits: 6,
  })
  return (
    <section className="panel padded barter">
      <div className="barter-kicker">
        <Calculator size={16} />{" "}
        {t("Barter · Simulação", "Barter · Simulation", "Barter · Simulación")}
      </div>
      <h2>
        {t(
          "Quanto da colheita cobre os insumos?",
          "How much of your harvest covers inputs?",
          "¿Cuánta cosecha cubre los insumos?",
        )}
      </h2>
      <p>
        {t(
          "Informe o custo total e o preço líquido que você receberia por unidade. Use valores sem separador de milhar.",
          "Enter total costs and the net price you would receive per unit. Omit thousands separators.",
          "Indica el costo total y el precio neto que recibirías por unidad. No uses separador de miles.",
        )}
      </p>
      <div className="barter-grid">
        <label>
          {t("Produção", "Output", "Producción")}
          <span className="crop-select">
            <Fruit id={crop} size={23} />
            <select
              value={crop}
              onChange={(e) => {
                const next = e.target.value as Product
                setCrop(next)
                changeUnit(planningUnits[next] ?? "kg")
              }}
            >
              {ids.map((id) => (
                <option value={id} key={id}>
                  {nameOf(id, lang)}
                </option>
              ))}
            </select>
          </span>
        </label>
        <label>
          {t("Unidade de entrega", "Delivery unit", "Unidad de entrega")}
          <select value={measure} onChange={(e) => changeUnit(e.target.value as Unit)}>
            {units.map((u) => (
              <option key={u} value={u}>
                {unit(u)}
              </option>
            ))}
          </select>
        </label>
        <div>
          <label htmlFor="input-cost">
            {t("Custo dos insumos", "Input cost", "Costo de insumos")}
          </label>
          <div className="barter-currency">
            <input
              inputMode="decimal"
              id="input-cost"
              value={cost}
              onChange={(e) => setCost(e.target.value)}
              aria-invalid={!!cost && !spending}
            />
            <select
              aria-label={t("Moeda", "Currency", "Moneda")}
              value={currency}
              onChange={(e) => {
                setCurrency(e.target.value)
                setCost("")
                setManual(false)
                setFx("")
              }}
            >
              <option>BRL</option>
              <option>USDT</option>
            </select>
          </div>
        </div>
        <label>
          {t("Preço líquido", "Net price", "Precio neto")} · R$ / {unit(measure)}
          <input
            inputMode="decimal"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            aria-invalid={!!price && !net}
          />
        </label>
        {currency === "USDT" && (
          <div className="barter-wide fx-input">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={manual}
                onChange={(e) => setManual(e.target.checked)}
              />
              {t("Usar taxa hipotética", "Use a hypothetical rate", "Usar una tasa hipotética")}
            </label>
            {manual ? (
              <label>
                {t("Taxa informada", "Manual rate", "Tasa manual")} · BRL / USDT
                <input
                  inputMode="decimal"
                  value={fx}
                  onChange={(e) => setFx(e.target.value)}
                  aria-invalid={!!fx && !exchange}
                />
              </label>
            ) : (
              <p>
                {rate
                  ? t(
                      "A simulação acompanha a taxa do painel.",
                      "The estimate follows the displayed rate.",
                      "La simulación sigue la tasa del panel.",
                    ) +
                    " " +
                    rate.source +
                    " · 1 USDT ≈ R$ " +
                    selectedRate
                  : t(
                      "USDT indisponível. Aguarde ou use uma taxa hipotética.",
                      "USDT unavailable. Wait or use a hypothetical rate.",
                      "USDT no disponible. Espera o usa una tasa hipotética.",
                    )}
              </p>
            )}
            {brl && (
              <strong>
                ≈ R$ {num(brl)} ·{" "}
                {manual
                  ? t("Hipótese pessoal", "Your assumption", "Hipótesis personal")
                  : t("Conversão indicativa", "Indicative conversion", "Conversión indicativa")}
              </strong>
            )}
          </div>
        )}
        <label className="barter-wide">
          {t(
            "Colheita prevista (opcional)",
            "Expected harvest (optional)",
            "Cosecha prevista (opcional)",
          )}{" "}
          · {unit(measure)}
          <input
            inputMode="decimal"
            value={volume}
            onChange={(e) => setVolume(e.target.value)}
            aria-invalid={!!volume && !harvest}
          />
        </label>
      </div>
      {invalid && (
        <p role="alert" className="yellow">
          {t(
            "Use valores positivos. Máximo de casas decimais por campo",
            "Use positive values. Maximum decimal places per field",
            "Usa valores positivos. Máximo de decimales por campo",
          )}{" "}
          ·{" "}
          {t(
            "custo 2, preço 4, taxa 6, colheita",
            "cost 2, price 4, rate 6, harvest",
            "costo 2, precio 4, tasa 6, cosecha",
          )}{" "}
          {decimals}.
        </p>
      )}
      <div className="scenario">
        <label className="flex justify-between gap-2" htmlFor="price-fall">
          {t("Queda hipotética do preço", "Hypothetical price drop", "Caída hipotética del precio")}{" "}
          <b>{drop}%</b>
        </label>
        <input
          id="price-fall"
          type="range"
          min="0"
          max="50"
          step="1"
          value={drop}
          onChange={(e) => setDrop(+e.target.value)}
        />
        <div aria-live="polite">
          {result ? (
            <>
              <div className="barter-values">
                <div>
                  <span>
                    {t("Ao preço informado", "At your stated price", "Al precio indicado")}
                  </span>
                  <strong>{qty(result.agreed)}</strong>
                </div>
                <div>
                  <span>{t("Com a queda", "After the drop", "Con la caída")}</span>
                  <strong>{qty(result.exposed)}</strong>
                </div>
              </div>
              {result.share !== null && (
                <p>
                  {num(result.share)}%{" "}
                  {t(
                    "da colheita ao preço informado.",
                    "of harvest at your price.",
                    "de la cosecha al precio indicado.",
                  )}
                </p>
              )}
              {harvest && result.exposed > harvest && (
                <p className="yellow">
                  {t(
                    "Com a queda, faltariam",
                    "After the drop, the shortfall would be",
                    "Con la caída, faltarían",
                  )}{" "}
                  {qty(result.exposed - harvest)}.
                </p>
              )}
            </>
          ) : (
            <p>
              {brl && net && !invalid
                ? t(
                    "Valores fora da escala suportada.",
                    "Values out of range.",
                    "Valores fuera de rango.",
                  )
                : t(
                    "Preencha os campos para comparar as quantidades.",
                    "Fill in the fields to compare quantities.",
                    "Completa los campos para comparar cantidades.",
                  )}
            </p>
          )}
        </div>
      </div>
      {hedge && (
        <details className="hedge">
          <summary>
            {t(
              "Simular proteção de preço",
              "Simulate price protection",
              "Simular cobertura de precio",
            )}{" "}
            <ChevronDown size={15} />
          </summary>
          <p>
            {t(
              "E se parte da colheita fosse vendida pelo preço informado e o restante após a queda?",
              "What if some of the harvest sold at your stated price and the rest after the drop?",
              "¿Y si vendieras parte de la cosecha al precio indicado y el resto después de la caída?",
            )}
          </p>
          <label htmlFor="fixed-share" className="flex justify-between gap-2">
            {t(
              "Parcela com preço combinado",
              "Share with agreed price",
              "Parte con precio acordado",
            )}{" "}
            <b>{fixedPercent}%</b>
          </label>
          <input
            id="fixed-share"
            type="range"
            min="0"
            max="100"
            step="1"
            value={fixedPercent}
            onChange={(e) => setFixedPercent(+e.target.value)}
          />
          <p>
            {t(
              "Quantidade arredondada para baixo",
              "Quantity rounded down",
              "Cantidad redondeada hacia abajo",
            )}{" "}
            · {qty(hedge.fixed)}
          </p>
          <div className="barter-values" aria-live="polite">
            <div>
              <span>{t("Sem preço combinado", "No price agreement", "Sin precio acordado")}</span>
              <strong className={hedge.without < 0 ? "shortfall" : ""}>
                {balanceText(hedge.without)}
              </strong>
            </div>
            <div>
              <span>{t("Com preço combinado", "With price agreement", "Con precio acordado")}</span>
              <strong className={hedge.with < 0 ? "shortfall" : ""}>
                {balanceText(hedge.with)}
              </strong>
            </div>
          </div>
          <p>
            {t(
              "Saldo após pagar só os insumos informados. A simulação supõe entrega integral e não inclui taxas de contratação. Se o preço subir, a parte combinada não acompanha a alta.",
              "Balance after the stated inputs only. Assumes full delivery and excludes contract fees. If prices rise, the agreed part misses the upside.",
              "Saldo después de pagar solo los insumos indicados. Supone entrega completa y excluye comisiones. Si el precio sube, la parte pactada no participa en la subida.",
            )}
          </p>
        </details>
      )}
      <details>
        <summary>
          <Info size={15} />
          {t(
            "Entenda barter e hedge",
            "How barter and hedging work",
            "Cómo funcionan el canje y la cobertura",
          )}{" "}
          <ChevronDown size={15} />
        </summary>
        <p>
          {t(
            "No barter, insumos podem ser pagos com parte da produção. Combinar uma quantidade antes da colheita pode reduzir o risco de queda de preço (hedge), mas a entrega continua devida mesmo se a safra cair. Uma dívida em USDT também varia em reais.",
            "In barter, farm inputs may be paid for with part of the harvest. Agreeing on quantity in advance can hedge price declines, but delivery is still due after a poor harvest. A USDT debt can also change in BRL.",
            "En el canje se pueden pagar insumos con parte de la cosecha. Pactar la cantidad puede cubrir una caída de precio, pero la entrega sigue pendiente aunque baje la producción. Una deuda en USDT también varía en reales.",
          )}
        </p>
        <p>
          {t(
            "Dividimos o custo em reais pelo preço por unidade, com e sem queda. Mantemos o câmbio igual nos dois cenários. Arredondamos para cima em unidades inteiras ou em milésimos de kg, L e t.",
            "We divide BRL cost by the unit price with and without the drop, holding the exchange rate constant. We round up to whole units or thousandths of kg, L and t.",
            "Dividimos el costo en reales por el precio unitario con y sin caída, con el mismo cambio. Redondeamos hacia arriba en unidades enteras o milésimas de kg, L y t.",
          )}
        </p>
      </details>
      <p className="note">
        {t(
          "Simulação educativa no seu dispositivo. Não fixa preço, não fecha contrato e não garante proteção.",
          "Educational estimate on your device. No price lock, contract or protection is provided.",
          "Simulación educativa en tu dispositivo. No fija precios ni genera contratos o garantías.",
        )}
      </p>
    </section>
  )
}
