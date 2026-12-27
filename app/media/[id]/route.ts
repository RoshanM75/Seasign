import { NextRequest } from 'next/server'
import { session, Problem, demo } from '@/lib/db'
import { media } from '@/lib/media'

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!demo) return new Response(null, { status: 404 })
  try {
    const { data, attachment } = await media(
      (await params).id,
      req.nextUrl.searchParams,
      session(req.cookies.get('session')?.value),
    )
    const headers = new Headers({
      'Cache-Control': 'private, no-store',
      'Content-Type': attachment ? 'application/octet-stream' : 'image/webp',
      'X-Content-Type-Options': 'nosniff',
      'Cross-Origin-Resource-Policy': 'same-origin',
    })
    if (attachment) headers.set('Content-Disposition', 'attachment; filename="' + attachment + '"')
    return new Response(new Uint8Array(data), { headers })
  } catch (e) {
    return new Response(null, { status: e instanceof Problem ? e.status : 404 })
  }
}
