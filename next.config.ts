import type { NextConfig } from "next"
const config: NextConfig = {
  async redirects() {
    return [{ source: "/", destination: "/pt", permanent: false }]
  },
  devIndicators: false,
  poweredByHeader: false,
  experimental: { cpus: 3 },
}
export default config
