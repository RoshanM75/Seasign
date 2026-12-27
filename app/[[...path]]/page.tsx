import { cookies } from 'next/headers'
import { load, session } from '@/lib/db'
import { Site } from '@/components/Site'
export const dynamic = 'force-dynamic'
export default async function Page({ params }: { params: Promise<{ path?: string[] }> }) {
  const path = (await params).path || []
  const data = load(
    session((await cookies()).get('session')?.value),
    path[0] === 'shared' ? path[1] : undefined,
  )
  return <Site key={path.join('/') + data.me?.id} path={path} data={data} />
}
