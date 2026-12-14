import { currentRate } from "@/lib/usdt-source"

export async function GET() {
  const rate = await currentRate()
  if (!rate)
    return Response.json(
      { available: false, pair: "USDT/BRL" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    )
  return Response.json(rate, {
    headers: { "Cache-Control": "public, max-age=0, s-maxage=30, must-revalidate" },
  })
}
