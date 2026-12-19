// Technical note 0.2, sections 4–5. Research output only, never a settlement feed.
// Input is a reviewed, normalized wholesale cell. The caller validates commercial
// terms, delivery, units, evidence, the cutoff and the quarterly cell register.
export const classes = ["N", "O", "F", "D"] as const
type Kind = (typeof classes)[number]
export const minimum = { N: 5, O: 3, F: 2, D: 3 }
export const weights = {
  principal: { N: 70, O: 20, F: 5, D: 5 },
  initial: { N: 0, O: 50, F: 30, D: 20 },
}
export type Evidence = {
  cell: string
  month: string
  kind: Kind
  // Original transaction or source dataset, shared by duplicate documents.
  origin: string
  // Seller group, reporting group or independent publishing institution.
  group: string
  price: number
  reviewed: boolean
  related?: boolean
}
const median = (xs: number[]) => {
  const sorted = [...xs].sort((a, b) => a - b)
  const i = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[i] : (sorted[i - 1] + sorted[i]) / 2
}
export function monthly(rows: Evidence[], cell: string, month: string) {
  const grouped = new Map<string, number[]>()
  const used = new Set<string>()
  const reserved = new Set<string>()
  // A duplicate origin with conflicting price or attribution needs manual review.
  const eligible = rows.filter(
    (r) =>
      r.cell === cell &&
      r.month === month &&
      r.reviewed &&
      !r.related &&
      r.origin.trim() &&
      r.group.trim() &&
      Number.isFinite(r.price) &&
      r.price > 0,
  )
  const priority: Kind[] = ["N", "O", "D", "F"]
  const originals = new Map<string, Evidence>()
  const conflicts = new Set<string>()
  for (const kind of priority)
    for (const r of eligible) {
      if (r.kind !== kind) continue
      const prior = originals.get(r.origin)
      if (!prior) originals.set(r.origin, r)
      else if (prior.kind === kind && (prior.price !== r.price || prior.group !== r.group))
        conflicts.add(r.origin)
    }
  for (const kind of priority) {
    for (const r of originals.values()) {
      if (
        r.kind !== kind ||
        conflicts.has(r.origin) ||
        used.has(r.origin) ||
        (kind !== "F" && reserved.has(r.group))
      )
        continue
      const key = kind + ":" + r.group
      if (!grouped.has(key)) grouped.set(key, [])
      grouped.get(key)!.push(r.price)
      used.add(r.origin)
    }
    if (kind !== "F")
      for (const r of originals.values())
        if (r.kind === kind && !conflicts.has(r.origin)) reserved.add(r.group)
  }
  const summaries = classes.map((kind) => {
    const values = Array.from(grouped)
      .filter(([k]) => k.startsWith(kind + ":"))
      .map(([, v]) => median(v))
    const m = median(values)
    const mad = median(values.map((v) => Math.abs(v - m)))
    const valid = values.filter((v) =>
      values.length >= 5 && mad > 0
        ? Math.abs(v - m) <= 3 * 1.4826 * mad
        : Math.abs(v - m) <= m * 0.2,
    )
    return [
      kind,
      {
        count: valid.length,
        held: values.length - valid.length,
        price: valid.length ? median(valid) : null,
      },
    ] as const
  })
  return Object.fromEntries(summaries) as Record<Kind, (typeof summaries)[number][1]>
}
export function pilot(rows: Evidence[], cell: string, month: string) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month) || !cell.trim()) throw Error("Invalid cell or month")
  const months = [0, 1, 2].map((offset) => {
    const d = new Date(month + "-01T00:00:00Z")
    d.setUTCMonth(d.getUTCMonth() - offset)
    return monthly(rows, cell, d.toISOString().slice(0, 7))
  })
  const ready = (mode: keyof typeof weights, n: number) =>
    months
      .slice(0, n)
      .every((period) =>
        classes.every((k) => weights[mode][k] === 0 || period[k].count >= minimum[k]),
      )
  const method = ready("principal", 3) ? "principal" : ready("initial", 2) ? "initial" : null
  if (!method) return { method, months, price: null, previous: null, change: null }
  const calc = (i: number) =>
    classes.reduce((total, k) => total + weights[method][k] * (months[i][k].price ?? 0), 0) / 100
  const price = calc(0),
    previous = calc(1)
  return { method, months, price, previous, change: price / previous - 1 }
}
