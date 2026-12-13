import { z } from "zod"
import { ids } from "./market"
const label = z
  .string()
  .trim()
  .min(1)
  .max(100)
  .regex(/^[^\p{Cc}]+$/u)
export const quote = z
  .object({
    product: z.enum(ids),
    market: label,
    region: label,
    unit: z.enum(["un", "dz", "kg"]),
    quality: label,
    cultivation: z.enum(["unknown", "organic", "conventional"]).default("unknown"),
    source: z.enum(["Conab", "CEASA"]),
    url: z.url({ protocol: /^https$/ }).max(1024),
    day: z.iso.date().refine((v) => v <= new Date().toISOString().slice(0, 10)),
    price: z.number().min(0.000001).max(9999999999),
    observedAt: z.iso.datetime({ offset: true }).nullable(),
  })
  .strict()
  .refine(
    (q) =>
      !q.observedAt || (q.observedAt.startsWith(q.day) && Date.parse(q.observedAt) <= Date.now()),
  )
export type Quote = z.infer<typeof quote>
export const batch = z.array(quote).min(1).max(500)
export const decision = z
  .object({ id: z.uuid(), status: z.enum(["approved", "rejected"]) })
  .strict()
