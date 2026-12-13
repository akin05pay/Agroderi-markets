// Explicit app credentials take precedence over Vercel's integration binding.
export const databaseUrl = () => process.env.DATABASE_URL || process.env.POSTGRES_URL

export function connectionSettings(uri: string) {
  if (!URL.canParse(uri)) throw new Error("Invalid PostgreSQL configuration")
  const url = new URL(uri)
  if (!["postgres:", "postgresql:"].includes(url.protocol) || !url.hostname) {
    throw new Error("Invalid PostgreSQL configuration")
  }
  // This parameter is intended for Prisma and is not a Postgres session variable.
  url.searchParams.delete("pgbouncer")
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
  const ca = process.env.SUPABASE_CA_CERT?.replaceAll("\\n", "\n")
  const ssl = local ? undefined : { rejectUnauthorized: true, ...(ca ? { ca } : {}) }
  return { uri: url.href, ssl }
}
