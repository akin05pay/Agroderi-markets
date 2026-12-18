import { type Dispatch, useState, useRef } from "react"
import { ArrowRight, Check, CreditCard, Wallet } from "lucide-react"
import { readAmount } from "@/lib/barter"
import { channels, maxPrice, type Action, type Paper, type Channel } from "@/lib/paper"
import type { Labels } from "./format"
import css from "./paper.module.css"

export default function PracticeFunds({
  a,
  l,
  dispatch,
  trade,
}: {
  a: Paper | null
  l: Labels
  dispatch: Dispatch<Action>
  trade: () => void
}) {
  const { t } = l
  const [channel, setChannel] = useState<Channel>("Pix")
  const [amount, setAmount] = useState("")
  const [agd, setAgd] = useState("")
  const [tether, setTether] = useState("")
  const convert = useRef<HTMLDivElement>(null)
  const [reset, setReset] = useState(false)
  const cash = Math.round((readAmount(amount, 2) ?? 0) * 100)
  const agdRate = a?.agdRate ?? readAmount(agd, 6)
  const usdtRate = a?.usdtRate ?? readAmount(tether, 6)
  const exceeded = cash + (a?.cash ?? 0) + (a?.agd ?? 0) > maxPrice
  const step = !a ? 0 : a.cash ? 1 : a.agd ? 2 : 3
  return (
    <div className={css.wallet}>
      <div className={css.path}>
        {["BRL", "AGD", "USDT"].map((code, i) => (
          <div key={code} data-current={step === i}>
            <span>
              {step > i ? <Check size={16} /> : i + 1} {code}
            </span>
            <strong>
              {i === 0
                ? l.brl(a?.cash ?? 0)
                : i === 1
                  ? l.agd(a?.agd ?? 0)
                  : l.tether(a?.usdt ?? 0)}
            </strong>
          </div>
        ))}
      </div>
      <div className={css.panel}>
        <h3>
          <CreditCard size={18} />
          {t("Créditos de treino", "Practice funds", "Créditos de práctica")}
        </h3>
        <p>
          {t(
            "Escolha um meio de pagamento para testar. Não há cobrança, QR Code, conexão ou assinatura.",
            "Choose a method to try. No charge, QR code, connection or signature.",
            "Elige un método de prueba. No hay cobro, código QR, conexión ni firma.",
          )}
        </p>
        <div className={css.channels}>
          {channels.map((c) => (
            <button key={c} aria-pressed={channel === c} onClick={() => setChannel(c)}>
              {l.channel(c)}
            </button>
          ))}
        </div>
        <label>
          {t("Valor virtual (R$)", "Virtual amount (BRL)", "Importe virtual (R$)")}
          <input
            autoComplete="off"
            inputMode="decimal"
            value={amount}
            aria-invalid={!!amount && (!cash || exceeded)}
            onChange={(e) => setAmount(e.target.value)}
          />
        </label>
        {exceeded && (
          <p className="down">
            {t(
              "Limite de treino de R$ 1 milhão.",
              "Practice limit of BRL 1 million.",
              "Límite de práctica de R$ 1 millón.",
            )}
          </p>
        )}
        {!a && (
          <>
            <p>
              {t(
                "Defina taxas hipotéticas fixas para esta sessão. Use até seis casas decimais.",
                "Set fixed hypothetical rates for this session, up to six decimal places.",
                "Define tasas hipotéticas fijas para esta sesión, con hasta seis decimales.",
              )}
            </p>
            <div className={css.pair}>
              <label>
                R$ / AGD
                <input
                  autoComplete="off"
                  inputMode="decimal"
                  value={agd}
                  aria-invalid={!!agd && !agdRate}
                  onChange={(e) => setAgd(e.target.value)}
                />
              </label>
              <label>
                R$ / USDT
                <input
                  autoComplete="off"
                  inputMode="decimal"
                  value={tether}
                  aria-invalid={!!tether && !usdtRate}
                  onChange={(e) => setTether(e.target.value)}
                />
              </label>
            </div>
          </>
        )}
        <button
          className={css.primary}
          disabled={!cash || !agdRate || !usdtRate || exceeded}
          onClick={() => {
            if (agdRate && usdtRate)
              dispatch({ type: "fund", amount: cash, channel, agdRate, usdtRate })
            setAmount("")
            requestAnimationFrame(() => convert.current?.scrollIntoView({ block: "center" }))
          }}
        >
          {t("Simular carga", "Simulate funding", "Simular carga")} · {l.channel(channel)}
        </button>
      </div>
      <div ref={convert} className={css.panel}>
        <h3>
          <Wallet size={18} />
          {t("Conversão virtual", "Virtual exchange", "Conversión virtual")}
        </h3>
        {a ? (
          <>
            <p>
              {t("Taxas de treino", "Practice rates", "Tasas de práctica")} · 1 AGD = R${" "}
              {l.currency(a.agdRate)} · 1 USDT = R$ {l.currency(a.usdtRate)}
            </p>
            <button
              className={css.exchange}
              disabled={!a.cash}
              onClick={() => dispatch({ type: "convert", to: "AGD" })}
            >
              <b>{t("Comprar AGD", "Buy AGD", "Comprar AGD")}</b>
              <span>
                {l.brl(a.cash)} <ArrowRight size={15} /> {l.agd(a.cash)}
              </span>
            </button>
            <button
              className={css.exchange}
              disabled={!a.agd}
              onClick={() => dispatch({ type: "convert", to: "USDT" })}
            >
              <b>{t("Trocar por USDT", "Swap to USDT", "Cambiar a USDT")}</b>
              <span>
                {l.agd(a.agd)} <ArrowRight size={15} /> {l.tether(a.agd)}
              </span>
            </button>
            {step === 3 && (
              <p role="status">
                {t("Disponível", "Available", "Disponible")} ·{" "}
                <strong className="up">{l.tether(a.usdt)}</strong>
              </p>
            )}
            <button className={css.primary} onClick={trade} disabled={!a.usdt}>
              {t("Ir para o trading", "Start trading", "Ir a operar")} <ArrowRight size={16} />
            </button>
            <div className={css.reset}>
              {!reset ? (
                <button onClick={() => setReset(true)}>
                  {t("Reiniciar treino", "Reset practice", "Reiniciar práctica")}
                </button>
              ) : (
                <>
                  <p>
                    {t(
                      "Apagar saldos, posições e histórico desta aba?",
                      "Clear balances, positions and history in this tab?",
                      "¿Borrar los saldos, posiciones e historial de esta pestaña?",
                    )}
                  </p>
                  <button onClick={() => setReset(false)}>
                    {t("Cancelar", "Cancel", "Cancelar")}
                  </button>
                  <button
                    className="down"
                    onClick={() => {
                      dispatch({ type: "reset" })
                      setReset(false)
                      setAgd("")
                      setTether("")
                      setAmount("")
                    }}
                  >
                    {t("Apagar treino", "Clear practice", "Borrar práctica")}
                  </button>
                </>
              )}
            </div>
          </>
        ) : (
          <p>
            {t(
              "Após a carga virtual, compre AGD e troque o saldo por USDT para praticar nos contratos. Todas as etapas são simuladas.",
              "After simulated funding, buy AGD and exchange the balance for USDT to practise trading. Every step is simulated.",
              "Tras la carga virtual, compra AGD y cambia el saldo por USDT para practicar. Todos los pasos son simulados.",
            )}
          </p>
        )}
      </div>
    </div>
  )
}
