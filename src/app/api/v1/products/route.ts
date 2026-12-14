import { categories, ids, products } from "@/lib/products"
import { languages, nameOf } from "@/lib/market"

export function GET() {
  return Response.json({
    count: ids.length,
    products: ids.map((id) => ({
      id,
      name: Object.fromEntries(languages.map((lang) => [lang, nameOf(id, lang)])),
      category: Object.fromEntries(
        languages.map((lang, i) => [lang, categories[products[id][3]][i]]),
      ),
    })),
  })
}
