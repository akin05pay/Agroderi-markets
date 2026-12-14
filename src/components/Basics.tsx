import { products, type Product, type Point, change } from "@/lib/market"
import { locale } from "@/lib/locale"
import {
  Apple,
  Beef,
  Bird,
  Carrot,
  Coffee,
  Egg,
  Factory,
  Leaf,
  Milk,
  Sprout,
  Tractor,
  Wheat,
} from "lucide-react"

// The original 4×4 photo grid has a fixed order independent of catalog sorting.
export const photoIds: Product[] = [
  "tomate",
  "batata",
  "cenoura",
  "banana-prata",
  "abacate",
  "cebola",
  "manga",
  "morango",
  "laranja-pera",
  "uva-italia",
  "alface",
  "alho",
  "abacaxi",
  "melancia",
  "pepino",
  "beterraba",
]
const groupIcons = [Apple, Carrot, Leaf, Wheat, Sprout, Factory, Beef, Milk, Tractor] as const
const specialIcons: Partial<Record<Product, typeof Apple>> = {
  cafe: Coffee,
  aves: Bird,
  frango: Bird,
  ovos: Egg,
}
export function Fruit({ id, size = 28 }: { id: Product; size?: number }) {
  const i = photoIds.indexOf(id)
  if (i === -1) {
    const category = products[id][3]
    const Icon = specialIcons[id] ?? groupIcons[category]
    return (
      <span
        className={"crop-icon group-" + category}
        style={{ width: size, height: size }}
        aria-hidden
      >
        <Icon size={Math.round(size * 0.62)} />
      </span>
    )
  }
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
