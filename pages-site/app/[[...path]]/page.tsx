import { Suspense } from 'react'
import { Site } from '@/components/Site'
import { entries } from '@/lib/traditions'
import { seed, studios } from '@/lib/seed'
import { browserPricing, type Data } from '@/lib/model'

// Only the fictional catalog is publishable. Never connect this build to a local user database.
const data: Data = {
  demo: true,
  me: null,
  works: seed('SGD'),
  artists: studios,
  saved: [],
  projects: [],
  orders: [],
  messages: [],
  pricing: browserPricing,
}
export const dynamicParams = false
export function generateStaticParams() {
  return [
    [],
    ['explore'],
    ['artists'],
    ['library'],
    ['studio'],
    ['saved'],
    ['guide'],
    ['account'],
    ['workspace'],
    ['workspace', 'upload'],
    ['orders'],
    ['orders', 'new'],
    ['work'],
    ...data.works.map((w) => ['work', w.id]),
    ...studios.map((s) => ['artists', s.id]),
    ...entries.map(([slug]) => ['library', slug]),
  ].map((path) => ({ path }))
}
export default async function Page({ params }: { params: Promise<{ path?: string[] }> }) {
  const { path = [] } = await params
  return (
    <Suspense fallback={<p>Loading SEASIGN…</p>}>
      <Site key={path.join('/')} data={data} path={path} />
    </Suspense>
  )
}
