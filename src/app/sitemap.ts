import { ids, languages } from "@/lib/market"
import { site } from "@/lib/site"
export default function sitemap() {
  return languages.flatMap((l) => ids.map((id) => ({ url: site + "/" + l + "/" + id })))
}
