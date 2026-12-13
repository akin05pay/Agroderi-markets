import { site } from "@/lib/site"
export default function robots() {
  return {
    rules: { user: "*", allow: "/", disallow: "/api/admin" },
    sitemap: site + "/sitemap.xml",
  }
}
