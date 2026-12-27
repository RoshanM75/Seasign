import type { NextConfig } from 'next'
const basePath = '/Seasign'
const config: NextConfig = {
  output: 'export',
  trailingSlash: true,
  basePath,
  env: { NEXT_PUBLIC_PAGES_BASE: basePath },
}
export default config
