import { ids, type Product, type Point, change } from "@/lib/market"
import { locale } from "@/lib/locale"
export function Fruit({ id, size = 28 }: { id: Product; size?: number }) {
  const i = ids.indexOf(id)
  return (
    <span
      className="fruit"
      aria-hidden
      style={{
        width: size,
        height: size,
        backgroundPosition: ((i % 4) * 100) / 3 + "% " + (Math.floor(i / 4) * 100) / 3 + "%",
      }}
    />
  )
}
export function Spark({ points }: { points: Point[] }) {
  const values = points.slice(-30).map((p) => p[1])
  const min = Math.min(...values),
    span = Math.max(...values) - min
  const down = (change(points)?.diff ?? 0) < 0
  return (
    <svg aria-hidden viewBox="0 0 74 28" className={"spark " + (down ? "down" : "up")}>
      <polyline
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
        points={values
          .map((v, i) =>
            [(i * 73) / (values.length - 1 || 1), span ? 25 - (22 * (v - min)) / span : 14].join(
              ",",
            ),
          )
          .join(" ")}
      />
    </svg>
  )
}
export function Delta({
  points,
  labels,
  full = false,
}: {
  points: Point[]
  labels: ReturnType<typeof locale>
  full?: boolean
}) {
  const c = change(points)
  if (!c) return <span>—</span>
  return (
    <span className={c.diff < 0 ? "down" : c.diff > 0 ? "up" : "muted"}>
      {full ? labels.signed(c.diff) + " (" : ""}
      {labels.signed(c.percent)}%{full ? ")" : ""}
    </span>
  )
}
