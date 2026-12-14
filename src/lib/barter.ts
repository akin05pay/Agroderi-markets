import type { Unit } from "./products"

// No currency symbols, exponents or thousands separators. A comma or dot separates decimals.
export function readAmount(raw: string, places: number) {
  const input = raw.trim().replace(",", ".")
  if (!/^\d{1,10}(\.\d+)?$/.test(input) || (input.split(".")[1]?.length ?? 0) > places) return null
  const amount = Number(input)
  return amount > 0 ? amount : null
}
export function precision(unit: Unit) {
  return ["kg", "l", "t"].includes(unit) ? 3 : 0
}

// Round up only at the physical unit boundary. Fractional bags/heads are not deliverable.
export function barter(cost: number, price: number, unit: Unit, drop: number, harvest?: number) {
  if (
    ![cost, price].every((n) => Number.isFinite(n) && n > 0) ||
    !Number.isInteger(drop) ||
    drop < 0 ||
    drop >= 100 ||
    (harvest !== undefined && (!Number.isFinite(harvest) || harvest <= 0))
  )
    return null
  const factor = 10 ** precision(unit)
  function required(percent: number) {
    const raw = (cost * factor * 100) / (price * percent)
    // Account for binary round-off at exact package boundaries.
    const nearest = Math.round(raw)
    return (
      (nearest > 0 && Math.abs(nearest - raw) <= Number.EPSILON * raw * 4
        ? nearest
        : Math.ceil(raw)) / factor
    )
  }
  const agreed = required(100)
  const exposed = required(100 - drop)
  if (!(agreed > 0) || exposed * factor > Number.MAX_SAFE_INTEGER / 8 || !Number.isFinite(exposed))
    return null
  return { agreed, exposed, share: harvest ? (100 * agreed) / harvest : null }
}

// Illustrative forward sale of part of the harvest at the stated net price.
export function balances(
  cost: number,
  price: number,
  unit: Unit,
  drop: number,
  harvest: number,
  fixedPercent: number,
) {
  if (
    !Number.isInteger(fixedPercent) ||
    fixedPercent < 0 ||
    fixedPercent > 100 ||
    !barter(cost, price, unit, drop, harvest)
  )
    return null
  const step = 10 ** precision(unit)
  const lots = Math.round(harvest * step)
  if (!Number.isSafeInteger(lots * 100) || lots / step !== harvest) return null
  const fixed = Math.floor((lots * fixedPercent) / 100) / step
  const lower = (price * (100 - drop)) / 100
  // Display residual totals in cents, never report an insignificant negative zero.
  const money = (n: number) => Math.round(n * 100) / 100 || 0
  if (!Number.isSafeInteger(Math.round(Math.max(harvest * price, cost) * 100))) return null
  return {
    fixed,
    without: money(harvest * lower - cost),
    with: money(fixed * price + (harvest - fixed) * lower - cost),
  }
}

// A hypothetical lot in BRL. Use integer cents and round only once, at the lot boundary.
export function lotEstimate(quantity: string, price: string, unit: Unit) {
  const volume = readAmount(quantity, precision(unit))
  const amount = readAmount(price, 2)
  if (!volume || !amount) return null
  const scale = 10 ** precision(unit)
  const scaled = Math.round(volume * scale) * Math.round(amount * 100)
  if (!Number.isSafeInteger(scaled)) return null
  const cents = Math.round(scaled / scale)
  return cents > 0 ? { volume, amount, total: cents / 100 } : null
}
