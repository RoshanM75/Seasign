import next from 'eslint-config-next/core-web-vitals'
import ts from 'eslint-config-next/typescript'
const config = [
  ...next,
  ...ts,
  {
    ignores: [
      '**/.next/**',
      '**/next-env.d.ts',
      'pages-site/out/**',
      'test-results/**',
      'playwright-report/**',
    ],
  },
  {
    rules: {
      // Private media must go directly to the authenticated, no-store image route.
      '@next/next/no-img-element': 'off',
    },
  },
]
export default config
