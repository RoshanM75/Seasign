import { NextRequest, NextResponse } from 'next/server'
import { ZodError } from 'zod'
import { demo, session, run, check, Problem } from '@/lib/db'
import { upload } from '@/lib/media'
import { signIn, actionFor } from '@/lib/actions'

export async function POST(req: NextRequest) {
  try {
    check(demo, 'Local simulator disabled.')
    const origin = req.headers.get('origin')
    check(!origin || new URL(origin).host === req.headers.get('host'), 'Same-origin requests only.')
    check(req.headers.get('x-seasign') === '1')
    const token = req.cookies.get('session')?.value
    const me = session(token)
    if (req.headers.get('content-type')?.startsWith('multipart/form-data')) {
      check(me && me.role === 'artist')
      check(Number(req.headers.get('content-length')) < 13 * 1024 * 1024, 'File too large.', 413)
      const form = await req.formData()
      return NextResponse.json(
        await upload(form.get('file') as File, JSON.parse(String(form.get('edits'))), me),
      )
    }
    const input = await req.json()
    if (['login', 'demo', 'register', 'logout'].includes(input?.action)) {
      const result = input.action === 'logout' ? null : signIn(input)
      if (token) run('DELETE FROM sessions WHERE token=?', token)
      const response = NextResponse.json({ id: result?.id })
      response.cookies.set('session', result?.token || '', {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        maxAge: result ? 604800 : 0,
      })
      return response
    }
    check(me, 'Sign in first.', 401)
    return NextResponse.json(actionFor(input, me))
  } catch (e) {
    if (e instanceof Problem) return NextResponse.json({ error: e.message }, { status: e.status })
    if (e instanceof ZodError || e instanceof SyntaxError)
      return NextResponse.json({ error: 'Check the required fields and limits.' }, { status: 400 })
    console.error(e)
    return NextResponse.json(
      { error: 'Could not complete this step. Please retry.' },
      { status: 500 },
    )
  }
}
