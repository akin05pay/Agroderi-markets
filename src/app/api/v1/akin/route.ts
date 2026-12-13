import { readIndex } from "@/lib/store"
export async function GET() {
  const data = await readIndex()
  return Response.json({ available: data.length > 0, data })
}
