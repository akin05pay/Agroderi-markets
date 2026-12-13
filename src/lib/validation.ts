import { z } from "zod"
import { ids } from "./market"
const label = z
  .string()
  .trim()
  .min(1)
  .max(100)
  .regex(/^[^\p{Cc}]+$/u)
const base = z
  .object({
    product: z.enum(ids),
    market: label,
    region: label,
    unit: z.enum(["un", "dz", "kg"]),
    quality: label,
    cultivation: z.enum(["unknown", "organic", "conventional"]).default("unknown"),
    url: z.url({ protocol: /^https$/ }).max(1024),
    price: z.number().min(0.000001).max(9999999999),
    observedAt: z.iso.datetime({ offset: true }).nullable(),
  })
  .strict()

const daily = base
  .extend({
    source: z.enum(["Conab", "CEASA"]),
    frequency: z.literal("day").default("day"),
    day: z.iso.date().refine((v) => v <= new Date().toISOString().slice(0, 10)),
  })
  .refine(
    (q) =>
      !q.observedAt || (q.observedAt.startsWith(q.day) && Date.parse(q.observedAt) <= Date.now()),
  )
const monthly = base
  .extend({
    source: z.literal("Agrolink"),
    frequency: z.literal("month"),
    product: z.literal("banana-prata"),
    unit: z.literal("kg"),
    observedAt: z.null(),
    quality: z.literal("unknown"),
    cultivation: z.literal("unknown"),
    day: z
      .string()
      .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
      .refine((v) => v >= "0001-01" && v < new Date().toISOString().slice(0, 7)),
  })
  .refine((q) => {
    const match =
      /^https:\/\/www\.agrolink\.com\.br\/cotacoes\/historico\/(ac|al|ap|am|ba|ce|df|es|go|ma|mt|ms|mg|pa|pb|pr|pe|pi|rj|rn|rs|ro|rr|sc|sp|se|to)\/banana-prata(?:-[a-z0-9]+)*\/?$/.exec(
        q.url,
      )
    return (
      match &&
      [match[1].toUpperCase(), "BR"].includes(q.region) &&
      q.market === "Agrolink-" + q.region
    )
  })
export const quote = z.discriminatedUnion("source", [daily, monthly])
export type Quote = z.infer<typeof quote>
export const batch = z.array(quote).min(1).max(500)
export const decision = z
  .object({ id: z.uuid(), status: z.enum(["approved", "rejected"]) })
  .strict()
