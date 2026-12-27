'use client'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useState } from 'react'
import {
  thumbnail,
  orderHref,
  pagesBase,
  projectHref,
  feeFor,
  money,
  preview,
  type Work,
} from '@/lib/model'
import { ButtonLink, Copy, Credit, SignIn, useApp } from './common'
import { Cards } from './Discovery'
import { OrderList } from './Orders'
import { Mannequin } from './Mannequin'

const guide = {
  English: [
    'Register your studio',
    'Choose a private password. Save your artist ID after registering.',
    'Upload a photo or scan. Only publish work you own and can share publicly.',
  ],
  'Bahasa Melayu': [
    'Daftar studio anda',
    'Pilih kata laluan peribadi. Simpan ID artis anda selepas mendaftar.',
    'Muat naik foto atau imbasan. Terbitkan hanya karya milik anda yang boleh dikongsi.',
  ],
  'Bahasa Indonesia': [
    'Daftarkan studio Anda',
    'Pilih kata sandi pribadi. Simpan ID seniman setelah mendaftar.',
    'Unggah foto atau hasil pindai. Terbitkan hanya karya Anda yang boleh dibagikan.',
  ],
  ខ្មែរ: [
    'ចុះឈ្មោះស្ទូឌីយោ',
    'ជ្រើសរើសពាក្យសម្ងាត់ ហើយរក្សាទុកលេខសម្គាល់សិល្បករ។',
    'បញ្ចូលរូបថត។ បង្ហោះតែស្នាដៃរបស់អ្នកដែលអាចចែករំលែកបាន។',
  ],
}
export function Guidance({ upload = false }: { upload?: boolean }) {
  const [lang, set] = useState<keyof typeof guide>('English')
  return (
    <div>
      <label>
        Guidance language
        <select value={lang} onChange={(e) => set(e.target.value as keyof typeof guide)}>
          {Object.keys(guide).map((l) => (
            <option key={l}>{l}</option>
          ))}
        </select>
      </label>
      <p>{upload ? guide[lang][2] : guide[lang][0] + (pagesBase ? '' : '. ' + guide[lang][1])}</p>
    </div>
  )
}
function Messages() {
  const { messages, send, me, works } = useApp()
  if (!messages.length) return null
  return (
    <>
      <h2>Requests & reports</h2>
      {messages.map((m) => (
        <div className="paper" key={m.id}>
          <strong>
            {m.kind} · #{m.id.slice(0, 8)} · {m.status}
          </strong>
          <p>
            {works.find((w) => w.id === m.work)?.title} {m.message}
          </p>
          {me?.id === m.artist && m.status !== 'Closed' && (
            <button
              onClick={() =>
                send({
                  action: 'status',
                  id: m.id,
                  status: m.status === 'Submitted' ? 'Reviewing' : 'Closed',
                })
              }
            >
              {m.status === 'Submitted' ? 'Mark reviewing' : 'Close'}
            </button>
          )}
        </div>
      ))}
    </>
  )
}
export function Account() {
  const { me, send, pending, demo, artists } = useApp()
  const register = useSearchParams().has('register')
  if (!demo) return <SignIn />
  const options = [{ id: 'designer', name: 'Demo designer' }, ...artists.filter((a) => a.demo)]
  return (
    <div className="page narrow">
      <p className="eyebrow">Local simulator · Test accounts</p>
      <h1>{register ? 'Artist sign-up' : me?.name || 'Account'}</h1>
      {!register && (
        <>
          {me && (
            <>
              <div className="row">
                {me.role === 'artist' ? (
                  <ButtonLink to="/workspace">Artist workspace</ButtonLink>
                ) : (
                  <ButtonLink to="/saved">Saved projects</ButtonLink>
                )}
                <button className="underline" onClick={() => send({ action: 'logout' }, '/')}>
                  Sign out
                </button>
              </div>
              {!me.demo && (
                <p>
                  Artist ID: {me.id} <Copy value={me.id} label="Copy ID" />
                </p>
              )}
              <OrderList />
              <Messages />
            </>
          )}
          <h3>{me ? 'Switch test account' : 'Choose a test account'}</h3>
          <p>
            {pagesBase
              ? 'Switch profiles to try both sides of a test order. All profiles, messages and projects stay in this browser.'
              : 'These shared accounts are for fictional examples. Use an individual login for private artwork.'}
          </p>
          <div className="row">
            {options
              .filter((a) => a.id !== me?.id)
              .map((a) => (
                <button
                  className="btn secondary"
                  key={a.id}
                  disabled={pending}
                  onClick={() =>
                    send(
                      { action: 'demo', id: a.id },
                      a.id === 'designer' ? '/account' : '/workspace',
                    )
                  }
                >
                  {a.name}
                </button>
              ))}
          </div>
          {!pagesBase && (
            <details>
              <summary>Artist sign-in</summary>
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  send(
                    { action: 'login', ...Object.fromEntries(new FormData(e.currentTarget)) },
                    '/workspace',
                  )
                }}
              >
                <label>
                  Artist ID
                  <input required name="id" autoComplete="username" />
                </label>
                <label>
                  Password
                  <input required type="password" name="password" autoComplete="current-password" />
                </label>
                <button className="btn" disabled={pending}>
                  Sign in
                </button>
              </form>
            </details>
          )}
          <Link className="textLink" href="/account?register=1">
            Register artist →
          </Link>
          {pagesBase && (
            <details>
              <summary>Reset browser demo</summary>
              <p>
                Remove test profiles, previews, swatches, projects, messages and orders saved by
                this demo in this browser. Restore the original four studies.
              </p>
              <button
                className="btn secondary"
                disabled={pending}
                onClick={() => {
                  if (window.confirm('Erase this browser’s SEASIGN demo data and start over?'))
                    send({ action: 'reset' }, '/')
                }}
              >
                Erase demo data
              </button>
            </details>
          )}
        </>
      )}
      {register && (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            send(
              { action: 'register', ...Object.fromEntries(new FormData(e.currentTarget)) },
              '/workspace',
            )
          }}
        >
          <Guidance />
          {pagesBase && (
            <p>Use fictional details. Anyone using this browser can open this demo profile.</p>
          )}
          <label>
            Public artist or studio name
            <input required name="name" maxLength={120} />
          </label>
          <label>
            Public location
            <input required name="location" maxLength={120} />
          </label>
          <label>
            About your practice
            <textarea required name="bio" maxLength={1500} />
          </label>
          {!pagesBase && (
            <label>
              Password · 8 or more characters
              <input
                type="password"
                name="password"
                minLength={8}
                maxLength={128}
                autoComplete="new-password"
                required
              />
            </label>
          )}
          <button className="btn" disabled={pending}>
            {pagesBase ? 'Create demo artist' : 'Create local account'}
          </button>
        </form>
      )}
    </div>
  )
}
export function Saved() {
  const { saved, works, projects, me } = useApp()
  const list = works.filter((w) => w.listed && saved.includes(w.id))
  return (
    <div className="page">
      <h1>Saved</h1>
      <h2>Swatch book</h2>
      {!me && <p>Guest favourites are saved on this browser.</p>}
      {list.length ? <Cards works={list} /> : <ButtonLink to="/explore">Find textiles</ButtonLink>}
      <h2>Studio projects</h2>
      {!projects.length && <ButtonLink to="/studio">Open Studio</ButtonLink>}
      <div className="cards">
        {projects.map((p) => {
          const w = works.find((v) => v.id === p.look.work)
          return w ? (
            <div key={p.id}>
              <Link className="tile" href={projectHref(p.id)}>
                <Mannequin look={p.look} />
              </Link>
              <Credit w={w} copy={false} />
              <Link className="textLink" href={projectHref(p.id)}>
                Open {p.look.garment} →
              </Link>
            </div>
          ) : (
            <p key={p.id}>Artwork withdrawn.</p>
          )
        })}
      </div>
    </div>
  )
}
function Report({ w }: { w: Work }) {
  const { send } = useApp()
  return (
    <details>
      <summary>Report misuse</summary>
      <form
        onSubmit={async (e) => {
          e.preventDefault()
          const form = e.currentTarget
          if (
            await send({
              action: 'message',
              artist: w.maker.id,
              work: w.id,
              kind: 'Misuse',
              message: new FormData(form).get('message'),
            })
          ) {
            form.reset()
            form.closest('details')?.removeAttribute('open')
          }
        }}
      >
        <label>
          Describe the issue and include evidence or a link
          <textarea name="message" required minLength={8} maxLength={1500} />
        </label>
        <button className="btn">File test report</button>
      </form>
    </details>
  )
}
export function Workspace() {
  const { me, works, orders, send, pricing } = useApp()
  const [price, setPrice] = useState(100)
  if (!me || me.role !== 'artist') return <SignIn artist />
  const portfolio = works.filter(
    (w) =>
      w.maker.id === me.id && !works.some((v) => v.series === w.series && v.version > w.version),
  )
  const licences = orders.filter((o) => o.licence)
  const totals = new Map<string, { paid: number; pending: number }>()
  for (const c of licences) {
    const q = c.revisions.at(-1)!.quote
    const total = totals.get(q.currency) || { paid: 0, pending: 0 }
    total[c.licence?.paidOut ? 'paid' : 'pending'] += q.price - q.fee
    totals.set(q.currency, total)
  }
  return (
    <section className="page">
      <p className="eyebrow">Artist workspace · Test data</p>
      <div className="between">
        <h1>{me.name}</h1>
        <ButtonLink to="/workspace/upload">Add artwork</ButtonLink>
      </div>
      {!me.demo && (
        <div className="paper">
          Save your sign-in ID: {me.id} <Copy label="Copy ID" value={me.id} />
        </div>
      )}
      <OrderList />
      <h2>Test earnings</h2>
      <div className="paper">
        {!totals.size && <p>No paid licences yet.</p>}
        {Array.from(totals).map(([currency, t]) => (
          <h3 key={currency}>
            {money(t.pending, currency)} pending · {money(t.paid, currency)} paid
          </h3>
        ))}
        <details>
          <summary>Earnings calculator</summary>
          <label>
            Licence price ({pricing.currency})
            <input
              type="number"
              value={price}
              min="0"
              step=".01"
              onChange={(e) => setPrice(+e.target.value)}
            />
          </label>
          Projected income:{' '}
          {money(
            Math.round(price * 100) - feeFor(Math.round(price * 100), pricing.feeBps),
            pricing.currency,
          )}{' '}
          after {pricing.feeBps / 100}% fee
        </details>
        {licences.map((c) => {
          const r = c.revisions.at(-1)!,
            q = r.quote,
            l = c.licence!
          return (
            <div className="ledger" key={c.id}>
              <Link className="textLink" href={orderHref(c.id)}>
                {works.find((w) => w.id === c.work)?.title} · #{l.receipt.slice(0, 8)} →
              </Link>
              <p>
                Licence {money(q.price, q.currency)} · Fee {money(q.fee, q.currency)} · Net{' '}
                {money(q.price - q.fee, q.currency)}
              </p>
              <small>
                {l.paidOut
                  ? 'Paid ' + l.paidOut.slice(0, 10)
                  : 'Pending · ' + q.payoutDays + ' days after ' + l.date.slice(0, 10)}{' '}
                · Test transaction {c.payments.at(-1)!.event}
              </small>
              {!l.paidOut && (
                <button onClick={() => send({ action: 'payout', id: c.id, revision: r.number })}>
                  Simulate payout
                </button>
              )}
            </div>
          )
        })}
      </div>
      <Messages />
      <h2>My artwork</h2>
      <div className="cards">
        {portfolio.map((w) => (
          <div key={w.id}>
            <img className="tile" alt={w.title} loading="lazy" src={thumbnail(w.id)} />
            <h3>{w.title}</h3>
            <small>
              Version {w.version} · {w.listed ? 'Published' : pagesBase ? 'Unlisted' : 'Private'}
            </small>
            <div className="row">
              <Link className="underline" href={'/workspace/upload?edit=' + w.id}>
                Edit & publish version
              </Link>
              {w.listed && (
                <button onClick={() => send({ action: 'unpublish', id: w.id })}>Unpublish</button>
              )}
            </div>
            {!pagesBase && !w.study && (
              <a className="underline" href={preview(w.id) + '?type=original'}>
                Get private original
              </a>
            )}
            <Report w={w} />
          </div>
        ))}
      </div>
    </section>
  )
}
