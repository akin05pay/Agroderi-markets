"use client"
import { useEffect, useState } from "react"
import { RefreshCw, ArrowUpRight } from "lucide-react"
import type { Lang } from "@/lib/market"
import { locale } from "@/lib/locale"
import { feeds, validRate, rateLifetime, type UsdtRate } from "@/lib/usdt"

export function useUsdt() {
  const [rate, setRate] = useState<UsdtRate | null>(null)
  const [busy, setBusy] = useState(true)
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    let running = false
    const controller = new AbortController()
    async function update() {
      if (document.hidden || running) return
      running = true
      setBusy(true)
      try {
        const response = await fetch("/api/v1/usdt", {
          cache: "no-store",
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10_000)]),
        })
        const data = response.ok ? await response.json() : null
        if (!controller.signal.aborted) setRate(validRate(data) ? data : null)
      } catch {
        if (!controller.signal.aborted) setRate(null)
      } finally {
        running = false
        if (!controller.signal.aborted) setBusy(false)
      }
    }
    void update()
    const timer = setInterval(update, 60_000)
    document.addEventListener("visibilitychange", update)
    return () => {
      controller.abort()
      clearInterval(timer)
      document.removeEventListener("visibilitychange", update)
    }
  }, [revision])
  useEffect(() => {
    if (!rate) return
    const timeout = setTimeout(
      () => setRate(null),
      Math.max(0, rate.observedAt + rateLifetime - Date.now()),
    )
    return () => clearTimeout(timeout)
  }, [rate])
  return { rate: validRate(rate) ? rate : null, busy, refresh: () => setRevision((n) => n + 1) }
}

export function UsdtTicker({
  lang,
  rate,
  busy,
  refresh,
}: { lang: Lang } & ReturnType<typeof useUsdt>) {
  const { t, code, signed } = locale(lang)
  return (
    <div className="usdt-ticker" aria-label="USDT/BRL" role="group">
      <span className="usdt-mark" aria-hidden>
        ₮
      </span>
      <b>USDT/BRL</b>
      {rate ? (
        <>
          <strong>
            R${" "}
            {rate.price.toLocaleString(code, {
              minimumFractionDigits: 4,
              maximumFractionDigits: 6,
            })}
          </strong>
          {rate.change24h !== null && (
            <span className={rate.change24h < 0 ? "down" : rate.change24h > 0 ? "up" : "muted"}>
              {signed(rate.change24h)}% · 24h
            </span>
          )}
        </>
      ) : (
        <span className="muted">
          {busy
            ? t("Consultando…", "Checking…", "Consultando…")
            : t("Indisponível", "Unavailable", "No disponible")}
        </span>
      )}
      <button
        type="button"
        disabled={busy}
        onClick={refresh}
        aria-label={t("Atualizar USDT", "Refresh USDT", "Actualizar USDT")}
      >
        <RefreshCw size={14} className={busy ? "animate-spin" : ""} />
      </button>
      <small>
        {rate ? (
          <>
            <a href={feeds[rate.source]} target="_blank" rel="noreferrer">
              {rate.source}
              <ArrowUpRight size={12} />
            </a>
            <time dateTime={new Date(rate.observedAt).toISOString()}>
              {new Date(rate.observedAt).toLocaleString(code, {
                timeZone: "UTC",
                day: "2-digit",
                month: "short",
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit",
                hourCycle: "h23",
              })}{" "}
              UTC
            </time>
          </>
        ) : (
          t("Referência externa", "External reference", "Referencia externa")
        )}
      </small>
    </div>
  )
}
