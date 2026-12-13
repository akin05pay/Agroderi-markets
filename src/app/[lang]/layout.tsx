import "@fontsource-variable/inter/index.css"
import "@fontsource/ibm-plex-mono/latin-500.css"
import "../globals.css"
import { languages, type Lang } from "@/lib/market"
import { notFound } from "next/navigation"
export default async function Layout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ lang: string }>
}) {
  const { lang } = await params
  if (!languages.includes(lang as Lang)) notFound()
  return (
    <html lang={lang}>
      <body>{children}</body>
    </html>
  )
}
