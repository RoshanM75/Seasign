'use client'
import Link from 'next/link'
import { createContext, useContext, useState, useEffect, useRef } from 'react'
import {
  ArrowRight,
  Bookmark,
  Check,
  Copy as CopyIcon,
  Menu,
  UserRound,
  X,
  ArrowUpRight,
} from 'lucide-react'
import { usePathname, useRouter } from 'next/navigation'
import {
  thumbnail,
  workHref,
  artistHref,
  pagesBase,
  money,
  allowed,
  feeFor,
  type Data,
  type Work,
  type Audience,
} from '@/lib/model'

type Result = { id: string; key?: string; url?: string; replayed?: boolean }
export async function post(payload: object): Promise<Result> {
  if (pagesBase) return (await import('@/lib/browser')).postLocal(payload)
  const res = await fetch('/api', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Seasign': '1' },
    body: JSON.stringify(payload),
  })
  const body = await res.json()
  if (!res.ok) throw Error(body.error || 'Could not save. Please retry.')
  return body
}
type Notice = { message: string; work?: Work; undo?: () => void }
type Context = Data & {
  notify: (message: string) => void
  toggle: (w: Work) => void
  send: (payload: object, url?: string | ((r: Result) => string)) => Promise<Result | undefined>
  pending: boolean
}
const AppContext = createContext<Context | null>(null)
export function useApp() {
  return useContext(AppContext)!
}
export function Shell({ data, children }: { data: Data; children: React.ReactNode }) {
  const router = useRouter()
  const [notice, setNotice] = useState<Notice>()
  const [pending, busy] = useState(false)
  const [bookmarks, mark] = useState(data.saved)
  const saved = pagesBase ? data.saved : bookmarks
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => {
    if (!data.me && !pagesBase) {
      const ids = JSON.parse(localStorage.getItem('swatches') || '[]')
      queueMicrotask(() => mark(ids))
    }
    return () => {
      if (timer.current) clearTimeout(timer.current)
    }
  }, [data.me])
  function flash(n: Notice) {
    if (timer.current) clearTimeout(timer.current)
    setNotice(n)
    timer.current = setTimeout(() => setNotice(undefined), 5000)
  }
  const notify = (message: string) => flash({ message })
  async function send(payload: object, url?: string | ((r: Result) => string)) {
    if (pending) return
    busy(true)
    try {
      const result = await post(payload)
      if (url) router.push(typeof url === 'string' ? url : url(result))
      if (!pagesBase) router.refresh()
      return result
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Could not save. Please retry.')
    } finally {
      busy(false)
    }
  }
  async function toggle(work: Work, enable = !saved.includes(work.id)) {
    try {
      if (data.me || pagesBase) await post({ action: 'bookmark', id: work.id, enable })
      const list = enable ? [...saved, work.id] : saved.filter((x) => x !== work.id)
      if (!data.me && !pagesBase) localStorage.setItem('swatches', JSON.stringify(list))
      if (!pagesBase) mark(list)
      flash({
        message: enable ? 'Saved to your swatch book' : 'Swatch removed',
        work,
        undo: () => {
          toggle(work, !enable)
          setNotice(undefined)
        },
      })
    } catch {
      notify('Could not update Saved. Please retry.')
    }
  }
  return (
    <AppContext.Provider value={{ ...data, notify, send, pending, saved, toggle }}>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <Header />
      <main id="main">{children}</main>
      <footer>
        <Logo />
        <p>
          {pagesBase
            ? 'Browser demo · Changes stay on this device · Test transactions only'
            : data.demo
              ? 'Local demo · Fictional studios & illustrative images · Test transactions only'
              : 'Textile reference library'}
        </p>
        {pagesBase && (
          <Link href="/guide">
            How to try the demo <ArrowUpRight />
          </Link>
        )}
        <Link href="/library">
          Textile library <ArrowUpRight />
        </Link>
      </footer>
      <div aria-live="polite">
        {notice && (
          <div className="toast">
            {notice.work && <img alt="" src={thumbnail(notice.work.id)} />}
            {notice.message}
            {notice.undo && <button onClick={notice.undo}>Undo</button>}
            <button aria-label="Dismiss" onClick={() => setNotice(undefined)}>
              <X />
            </button>
          </div>
        )}
      </div>
    </AppContext.Provider>
  )
}
export function Stitch() {
  return (
    <svg
      aria-hidden="true"
      className="stitch"
      viewBox="0 0 40 40"
      fill="none"
      stroke="currentColor"
      strokeWidth="3.5"
    >
      {[0, 45, 90, 135].map((a) => (
        <g key={a} transform={`rotate(${a} 20 20)`}>
          <path d="M16 3v12m8 10v12M24 3v12m-8 10v12" />
        </g>
      ))}
    </svg>
  )
}
function Logo() {
  return (
    <Link href="/" className="logo" aria-label="SEASIGN home">
      <Stitch />
      SEASIGN
    </Link>
  )
}
function Header() {
  const { me, saved } = useApp()
  const [open, set] = useState(false)
  const path = usePathname()
  return (
    <header
      onKeyDown={(e) => {
        if (e.key === 'Escape') set(false)
      }}
    >
      <Logo />
      <nav aria-label="Main" className={open ? 'open' : ''}>
        {Object.entries({
          explore: 'Explore',
          artists: 'Artists',
          library: 'Textile library',
          studio: 'Studio',
        }).map(([to, label]) => (
          <Link
            key={to}
            onClick={() => set(false)}
            href={'/' + to}
            aria-current={path.split('/')[1] === to ? 'page' : undefined}
          >
            {label}
          </Link>
        ))}
      </nav>
      <div className="utility">
        <Link aria-label="Saved" href="/saved">
          <Bookmark />
          {saved.length > 0 && <b>{saved.length}</b>}
          <span>Saved</span>
        </Link>
        <Link aria-label="Account" href="/account">
          <UserRound />
          <span>{me ? (me.role === 'artist' ? 'Artist' : 'Designer') : 'Account'}</span>
        </Link>
        <button className="menu" aria-expanded={open} aria-label="Menu" onClick={() => set(!open)}>
          {open ? <X /> : <Menu />}
          <span>Menu</span>
        </button>
      </div>
    </header>
  )
}
export function ButtonLink({
  to,
  children,
  secondary = false,
}: {
  to: string
  children: React.ReactNode
  secondary?: boolean
}) {
  return (
    <Link className={'btn' + (secondary ? ' secondary' : '')} href={to}>
      {children}
      {!secondary && <ArrowRight />}
    </Link>
  )
}
export function BookmarkButton({ w }: { w: Work }) {
  const { toggle, saved } = useApp()
  const has = saved.includes(w.id)
  return (
    <button
      className="bookmark"
      aria-label={(has ? 'Remove ' : 'Save ') + w.title}
      aria-pressed={has}
      onClick={() => toggle(w)}
    >
      <Bookmark fill={has ? 'currentColor' : 'none'} />
    </button>
  )
}
export function Copy({ value, label = 'Copy credit' }: { value: string; label?: string }) {
  const [done, set] = useState(false)
  const { notify } = useApp()
  return (
    <button
      className="copy"
      aria-label={label}
      title={label}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value)
          set(true)
          notify(label === 'Copy credit' ? 'Artist credit copied' : 'Copied')
          setTimeout(() => set(false), 1800)
        } catch {
          window.prompt(label, value)
        }
      }}
    >
      {done ? <Check /> : <CopyIcon />}
      <span>{done ? 'Copied' : label}</span>
    </button>
  )
}
export function Credit({ w, copy = true }: { w: Work; copy?: boolean }) {
  return (
    <div className="credit">
      <div>
        <Link className="workName" href={workHref(w.id)}>
          {w.title} <ArrowUpRight />
        </Link>
        <div className="meta">
          <Link href={artistHref(w.maker.id)}>{w.maker.name}</Link> · {w.origin} · {w.technique}
        </div>
      </div>
      {copy && <Copy value={w.credit} />}
    </div>
  )
}
export function Terms({
  w,
  scope,
  onScope,
  fee,
}: {
  w: Work
  scope: Audience
  fee?: number
  onScope?: (s: Audience) => void
}) {
  const { pricing } = useApp()
  const a = w[scope],
    can = (key: Parameters<typeof allowed>[2]) => allowed(w, scope, key)
  const enabled = can('preview') && (scope === 'personal' || can('commercial'))
  return (
    <div className="terms">
      {onScope && (
        <div className="segments">
          {(['personal', 'commercial'] as const).map((s) => (
            <button key={s} aria-pressed={scope === s} onClick={() => onScope(s)}>
              {s === 'personal' ? 'Personal' : 'Commercial'}
              <br />
              {w[s].allow.includes('preview') ? money(w[s].price, w.currency) : 'View only'}
            </button>
          ))}
        </div>
      )}
      {enabled ? (
        <>
          <strong>
            {scope === 'personal' ? 'Personal' : 'Commercial'} · {money(a.price, w.currency)}
          </strong>
          <p>
            {a.conditions} Artist approval required. {can('placement') ? 'Move' : 'Fixed placement'}
            {can('scale') ? ', resize' : ''}
            {can('repeat') ? ', repeat' : ''}
            {can('rotate') ? ', rotate' : ''}.{' '}
            {can('recolour') ? 'Recolouring allowed.' : 'Keep original colours.'}{' '}
            {!pagesBase && can('download') ? 'Print file after licensing.' : 'No file downloads.'}
          </p>
          <small>
            {w.maker.name} receives{' '}
            {money(a.price - (fee ?? feeFor(a.price, pricing.feeBps)), w.currency)} per test
            licence. Preview grants no production rights.
          </small>
        </>
      ) : (
        <p>View only. The artist hasn’t offered this licence. Ask before using the design.</p>
      )}
    </div>
  )
}
export function Empty({
  title = 'Unavailable',
  children,
}: {
  title?: string
  children?: React.ReactNode
}) {
  return (
    <section className="page narrow">
      <h1>{title}</h1>
      {children || <ButtonLink to="/explore">Explore textiles</ButtonLink>}
    </section>
  )
}
export function SignIn({ artist = false, back }: { artist?: boolean; back?: string }) {
  const path = usePathname()
  const { send, pending, demo } = useApp()
  if (!demo)
    return (
      <Empty title="Local demo disabled">
        <ButtonLink to="/library">Textile library</ButtonLink>
      </Empty>
    )
  return (
    <section className="page narrow">
      <p className="eyebrow">Local demo</p>
      <h1>{artist ? 'Share my artwork' : 'Designer sign-in'}</h1>
      <p>
        {pagesBase
          ? artist
            ? 'Use a test image. Only a watermarked preview stays in this browser. You can switch profiles in Account.'
            : 'Choose the demo designer to try a commission. Requests and test payments stay in this browser.'
          : artist
            ? 'Create a private artist login to keep your originals secure. Use only test artwork in the shared Studio 03 account.'
            : 'Use the test designer account to save projects or request a licence.'}
      </p>
      <div className="row">
        <button
          disabled={pending}
          className="btn"
          onClick={() =>
            send({ action: 'demo', id: artist ? 'studio-03' : 'designer' }, back || path)
          }
        >
          {artist ? 'Use Studio 03' : 'Use demo designer'} <ArrowRight />
        </button>
        {artist && (
          <ButtonLink secondary to="/account?register=1">
            Register artist
          </ButtonLink>
        )}
      </div>
    </section>
  )
}
