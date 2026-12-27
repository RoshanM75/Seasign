import type { NextConfig } from 'next'
const config: NextConfig = {
  devIndicators: false,
  allowedDevOrigins: ['127.0.0.1'],
  serverExternalPackages: ['sharp'],
  outputFileTracingIncludes: { '/*': ['./demo-assets/*', './lib/migrations/*.sql'] },
}
export default config
