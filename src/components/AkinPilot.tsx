import type { Lang } from "@/lib/market"
import { locale } from "@/lib/locale"
import { classes, minimum, weights, pilot } from "@/lib/akinPilot"
import { placeKey, type Place } from "@/lib/desk"

export default function AkinPilot({ p, lang, month }: { p: Place; lang: Lang; month: string }) {
  const { t, num } = locale(lang)
  const labels = {
    N: t("Negócios", "Trades", "Negocios"),
    O: t("Ofertas firmes", "Firm asks", "Ofertas firmes"),
    F: t("Fontes públicas", "Public sources", "Fuentes públicas"),
    D: t("Informados", "Reported", "Informados"),
  }
  const series = p.rows.filter((r) => r.day.startsWith(month))
  // Pending bulletins cannot enter the reviewed evidence set.
  const analysis = pilot([], placeKey(p), month)
  const latest = series.at(-1)
  return (
    <details className="akin-pilot">
      <summary>
        {t("Metodologia proposta", "Proposed methodology", "Metodología propuesta")} · AKIN v0.2
      </summary>
      <p>
        {month} · {p.market} · {p.grade}
      </p>
      <p>
        {t("Registros no mês", "Monthly records", "Registros del mes")} {series.length} ·{" "}
        {t("Origem em análise", "Source under review", "Fuente en revisión")}{" "}
        {series.length ? p.source : "—"}
      </p>
      {p.wholesale && latest && p.product === "ovos" && /^CX\. 30 DUZIAS$/.test(p.unit) && (
        <p>
          {t("Conversão física", "Physical conversion", "Conversión física")} · R${" "}
          {num(latest.cents / 100)} ÷ 30 ≈ R$ {num(latest.cents / 3000)} /{" "}
          {t("dúzia", "dozen", "docena")}
        </p>
      )}
      {p.wholesale && p.product === "tomate" && p.unit.includes("20 / 22") && (
        <p>
          {t(
            "Sem peso líquido exato, a caixa não entra no cálculo por kg.",
            "An exact net weight is required for a price per kg.",
            "Se requiere peso neto exacto para calcular por kg.",
          )}
        </p>
      )}
      <p>
        {t(
          "Grupos validados / mínimo · pesos inicial e principal",
          "Verified groups / minimum · initial and main weights",
          "Grupos validados / mínimo · pesos inicial y principal",
        )}
      </p>
      {classes.map((k) => (
        <p className="flex justify-between gap-2" key={k}>
          <b>{labels[k]}</b>
          <span>
            {analysis.months[0][k].count}/{minimum[k]} · {weights.initial[k]}% /{" "}
            {weights.principal[k]}%
          </span>
        </p>
      ))}
      <p>
        {t(
          "Cada grupo contribui com a mediana dos preços válidos. Calculamos a mediana dos grupos por classe e aplicamos os pesos. Boletins repetidos não criam novas fontes.",
          "Each group contributes its median valid price. Class medians are weighted. Repeat bulletins do not add independent sources.",
          "Cada grupo aporta su mediana de precios válidos. Se ponderan las medianas por clase. Boletines repetidos no añaden fuentes.",
        )}
      </p>
      <p className="yellow">
        {t(
          "Cálculo suspenso. O método inicial exige dois meses consecutivos e o principal, três. Não redistribuímos pesos ausentes.",
          "Calculation suspended. Initial requires two consecutive months and main requires three. No missing weight is redistributed.",
          "Cálculo suspendido. El método inicial exige dos meses consecutivos y el principal, tres. No se redistribuyen pesos.",
        )}
      </p>
    </details>
  )
}
