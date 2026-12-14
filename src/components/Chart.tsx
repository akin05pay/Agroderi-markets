"use client"
import { useEffect, useRef } from "react"
import {
  AreaSeries,
  CandlestickSeries,
  LineSeries,
  HistogramSeries,
  ColorType,
  createChart,
  CrosshairMode,
  LineStyle,
  type Time,
} from "lightweight-charts"
import { moving, type Point, type Lang, type WeeklyCandle } from "@/lib/market"
import { locale } from "@/lib/locale"

export type Style = "area" | "line" | "bars" | "candles"
export default function Chart({
  points,
  lang,
  style,
  average,
  candles,
}: {
  points: Point[]
  lang: Lang
  style: Style
  average: boolean
  candles?: WeeklyCandle[]
}) {
  const container = useRef<HTMLDivElement>(null)
  const tooltip = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const host = container.current!,
      tip = tooltip.current!
    const { code, num, date, t } = locale(lang)
    const chart = createChart(host, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: "transparent" },
        textColor: "#8d9bad",
        fontFamily: "Inter Variable, sans-serif",
        fontSize: 11,
      },
      localization: { locale: code, priceFormatter: num },
      grid: {
        vertLines: { color: "#212932", style: LineStyle.Dashed },
        horzLines: { color: "#242c35", style: LineStyle.Dashed },
      },
      rightPriceScale: {
        borderVisible: false,
        scaleMargins: { top: 0.1, bottom: 0.09 },
        minimumWidth: 54,
      },
      timeScale: {
        borderVisible: false,
        rightOffset: 2,
        fixLeftEdge: true,
        fixRightEdge: true,
        minBarSpacing: 0.05,
        tickMarkFormatter: (time: Time) =>
          new Date(Number(time) * 1000)
            .toLocaleDateString(code, {
              day: points[0][0].length === 10 ? "numeric" : undefined,
              month: "short",
              timeZone: "UTC",
              year: points[0][0].length === 7 ? "2-digit" : undefined,
            })
            .replace(" de ", " ")
            .replace(".", ""),
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: { color: "#64748b" },
        horzLine: { color: "#64748b" },
      },
      handleScroll: { vertTouchDrag: false },
    })
    const color = "#24d69b"
    const common = {
      priceLineColor: color,
      priceLineStyle: LineStyle.Dashed,
      lastValueVisible: true,
    }
    const times = new Map(candles?.map((c) => [Date.parse(c.last) / 1000, c]))
    function addSeries() {
      if (style === "candles" && candles) {
        const red = "#fa6074"
        const series = chart.addSeries(CandlestickSeries, {
          upColor: color,
          downColor: red,
          wickUpColor: color,
          wickDownColor: red,
          borderVisible: false,
          priceLineStyle: LineStyle.Dashed,
        })
        series.setData(
          candles.map(({ last, open, high, low, close }) => ({
            time: (Date.parse(last) / 1000) as Time,
            open,
            high,
            low,
            close,
          })),
        )
        return series
      }
      const series =
        style === "area"
          ? chart.addSeries(AreaSeries, {
              ...common,
              lineColor: color,
              lineWidth: 2,
              topColor: "rgba(28,218,149,.36)",
              bottomColor: "rgba(28,218,149,.01)",
              pointMarkersVisible: points.length === 1,
            })
          : style === "line"
            ? chart.addSeries(LineSeries, {
                ...common,
                color,
                lineWidth: 2,
                pointMarkersVisible: points.length === 1,
              })
            : chart.addSeries(HistogramSeries, { ...common, color })
      series.setData(mapData(points))
      return series
    }
    const series = addSeries()
    function mapData(p: Point[]) {
      return p.map(([day, value]) => ({ time: (Date.parse(day) / 1000) as Time, value }))
    }
    if (average)
      chart
        .addSeries(LineSeries, {
          color: "#efa758",
          lineWidth: 2,
          lastValueVisible: false,
          priceLineVisible: false,
        })
        .setData(
          mapData(
            moving(
              style === "candles" && candles
                ? candles.map((c): Point => [c.last, c.close])
                : points,
              7,
            ),
          ),
        )
    chart.timeScale().fitContent()
    const observer = new ResizeObserver(() => chart.timeScale().fitContent())
    observer.observe(host)
    chart.subscribeCrosshairMove((e) => {
      const row = e.seriesData.get(series)
      const week = times.get(Number(e.time))
      if (!e.point || !row || (!week && !("value" in row))) {
        tip.hidden = true
        return
      }
      tip.hidden = false
      if (week) {
        tip.textContent = [
          date(week.first) + " – " + date(week.last),
          week.count + t(" observações", " observations", " observaciones"),
          t("Abertura ", "Open ", "Apertura ") +
            num(week.open) +
            "  ·  " +
            t("Máx. ", "High ", "Máx. ") +
            num(week.high),
          t("Fechamento ", "Close ", "Cierre ") +
            num(week.close) +
            "  ·  " +
            t("Mín. ", "Low ", "Mín. ") +
            num(week.low),
        ].join("\n")
      } else if ("value" in row) {
        tip.textContent =
          date(new Date(Number(e.time) * 1000).toISOString().slice(0, points[0][0].length)) +
          " · " +
          num(row.value)
      }
      const left =
        e.point.x + tip.offsetWidth + 12 > host.clientWidth
          ? e.point.x - tip.offsetWidth - 12
          : e.point.x + 12
      tip.style.left = Math.max(0, left) + "px"
      tip.style.top =
        Math.max(
          0,
          Math.min(
            host.clientHeight - tip.offsetHeight,
            e.point.y < tip.offsetHeight + 20 ? e.point.y + 18 : e.point.y - tip.offsetHeight - 12,
          ),
        ) + "px"
    })
    return () => {
      observer.disconnect()
      chart.remove()
      tip.hidden = true
    }
  }, [points, lang, style, average, candles])
  return (
    <div className="plot">
      <div ref={container} className="absolute inset-0" />
      <div className="tip" hidden ref={tooltip} />
    </div>
  )
}
