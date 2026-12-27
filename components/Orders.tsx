'use client'
import { useState } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import {
  orderHref,
  pagesBase,
  type Project,
  type Commission,
  type Look,
  type Work,
  type Revision,
  type Brief,
  money,
  feeFor,
  stages,
} from '@/lib/model'
import { Credit, Empty, Terms, useApp, ButtonLink, SignIn } from './common'
import { Mannequin } from './Mannequin'

export function Proof({ w, l }: { w: Work; l: Look }) {
  return (
    <div className="proof">
      <div>
        <Mannequin look={l} />
      </div>
      <Credit w={w} />
      <small>
        Visual estimate · v{w.version} · {l.garment} / {l.view} / {l.body} · {l.palette} · {l.scale}
        % · X {l.x}, Y {l.y} · {l.angle}° · {l.repeat ? 'Repeat' : 'Single tile scale'}
      </small>
    </div>
  )
}
function Quote({ r }: { r: Revision }) {
  const { quote: q, brief: b, look: l } = r
  const commercial = l.scope === 'commercial'
  const lines: [string, number][] = [
    ['Licence', q.price],
    ['↳ Artist share', q.price - q.fee],
    ['↳ Service fee', q.fee],
  ]
  if (commercial)
    lines.push(
      [b.sample + ' sample × 1', q.sample],
      ['Production × ' + b.quantity, q.unit * b.quantity],
      ['Delivery per run', q.delivery],
    )
  lines.push([
    'Total for one order',
    q.price + (commercial ? q.sample + q.unit * b.quantity + q.delivery : 0),
  ])
  return (
    <div className="quote">
      {lines.map(([name, value]) => (
        <div className="between" key={name}>
          <span>{name}</span>
          <strong>{money(value, q.currency)}</strong>
        </div>
      ))}
    </div>
  )
}
export function RequestForm({ project, revision }: { project: Project; revision?: Commission }) {
  const { works, send, pricing, pending } = useApp()
  const w = works.find((w) => w.id === project.look.work)
  const prev = revision?.revisions.at(-1)
  const l = project.look
  const [b, set] = useState<Brief>(
    prev?.brief || {
      use: '',
      method: 'Digital print',
      quantity: l.scope === 'personal' ? 1 : 24,
      territory: 'Singapore',
      months: 12,
      changes: '',
      sample: 'Garment',
    },
  )
  if (!w || !w.listed) return <Empty title="This work is no longer available" />
  const price = w[l.scope].price
  const commercial = l.scope === 'commercial'
  const invalid = b.method !== 'Digital print'
  return (
    <section className="page">
      <p className="eyebrow">Test commission</p>
      <h1>{revision ? 'Revise request' : 'Request a licence'}</h1>
      <div className="detail">
        <div>
          <Proof w={w} l={l} />
          <Terms w={w} scope={l.scope} />
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            send(
              {
                action: 'submit',
                project: project.id,
                expected: l,
                id: revision?.id,
                revision: prev?.number,
                brief: b,
              },
              (r) => orderHref(r.id),
            )
          }}
        >
          {prev && <p>Artist feedback: {prev.note}</p>}
          <label>
            Intended use
            <textarea
              required
              value={b.use}
              maxLength={1500}
              placeholder="Tell the artist about the project"
              onChange={(e) => set({ ...b, use: e.target.value })}
            />
          </label>
          {commercial && (
            <>
              <label>
                Production method
                <select
                  value={b.method}
                  onChange={(e) => set({ ...b, method: e.target.value as Brief['method'] })}
                >
                  <option>Digital print</option>
                  <option>Screen print</option>
                  <option>Hand weaving</option>
                </select>
              </label>
              {invalid && (
                <p role="alert">
                  The test workshop only supports digital print. Ask the artist about other
                  processes.
                </p>
              )}
              <div className="pair">
                <label>
                  One sample
                  <select
                    value={b.sample}
                    onChange={(e) => set({ ...b, sample: e.target.value as Brief['sample'] })}
                  >
                    <option>Garment</option>
                    <option>Textile</option>
                  </select>
                </label>
                <label>
                  Production quantity
                  <input
                    required
                    type="number"
                    min="1"
                    max="5000"
                    value={b.quantity || ''}
                    onChange={(e) => set({ ...b, quantity: +e.target.value })}
                  />
                </label>
              </div>
            </>
          )}
          <div className="pair">
            <label>
              Territory
              <input
                required
                value={b.territory}
                maxLength={120}
                onChange={(e) => set({ ...b, territory: e.target.value })}
              />
            </label>
            <label>
              Months
              <input
                type="number"
                required
                min="1"
                max="60"
                value={b.months || ''}
                onChange={(e) => set({ ...b, months: +e.target.value })}
              />
            </label>
          </div>
          <label>
            Requested changes
            <textarea
              value={b.changes}
              maxLength={1500}
              onChange={(e) => set({ ...b, changes: e.target.value })}
            />
          </label>
          {!invalid && (
            <Quote
              r={{
                look: l,
                brief: b,
                number: 1,
                status: 'Submitted',
                created: '',
                note: '',
                quote: { ...pricing, price, fee: feeFor(price, pricing.feeBps) },
              }}
            />
          )}
          <button disabled={pending || invalid} className="btn">
            {revision ? 'Resubmit request' : 'Submit for approval'}
          </button>
        </form>
      </div>
    </section>
  )
}
function Details({ r }: { r: Revision }) {
  const { brief: b, look: l } = r
  return (
    <div>
      <strong>
        Revision {r.number} · {r.status}
      </strong>
      <p>
        {b.use} · {b.territory} · {b.months} months
        {l.scope === 'commercial' &&
          ' · ' +
            b.method +
            ' · 1 ' +
            b.sample.toLowerCase() +
            ' sample + ' +
            b.quantity +
            ' units'}
      </p>
      {b.changes && <p>Requested changes: {b.changes}</p>}
      {r.note && <p>Artist: {r.note}</p>}
      <small>
        Submitted {r.created.slice(0, 10)}
        {r.decided && ' · Decision ' + r.decided.slice(0, 10)}
      </small>
      <Quote r={r} />
    </div>
  )
}
export function status(c: Commission) {
  if (!c.licence) return c.revisions.at(-1)!.status
  if (c.runs.length) return stages[c.runs.at(-1)!.stage]
  return c.samples.length ? 'Sample review' : 'Licensed'
}
export function OrderList() {
  const { orders, works } = useApp()
  return (
    <>
      <h2>Orders</h2>
      {orders.length ? (
        <div className="indexList">
          {orders.map((c) => (
            <Link key={c.id} href={orderHref(c.id)}>
              <span>
                {works.find((w) => w.id === c.work)?.title} · {c.revisions.at(-1)!.look.garment}
              </span>
              <small>
                #{c.id.slice(0, 6)} · {status(c)} →
              </small>
            </Link>
          ))}
        </div>
      ) : (
        <p>No commissions yet.</p>
      )}
    </>
  )
}
export function Orders({ id, revise }: { id?: string; revise?: boolean }) {
  const { orders, projects, me, works } = useApp()
  const params = useSearchParams()
  if (!me) return <SignIn />
  if (!id)
    return (
      <div className="page">
        <OrderList />
      </div>
    )
  const c = orders.find((o) => o.id === id)
  if ((id === 'new' || revise) && me.role === 'designer') {
    const p = projects.find((v) => v.id === params.get('project'))
    if (p && (!revise || c)) return <RequestForm project={p} revision={c} />
  }
  const w = works.find((v) => v.id === c?.work)
  if (!c || !w) return <Empty title="Order unavailable" />
  return <Order c={c} w={w} />
}
function Order({ c, w }: { c: Commission; w: Work }) {
  const { me, send, pending, notify } = useApp()
  const [note, setNote] = useState('')
  const [accept, setAccept] = useState(false)
  const l = c.licence,
    r = c.revisions.at(-1)!,
    s = c.samples.at(-1)
  const buyer = me?.id === c.buyer
  const commercial = r.look.scope === 'commercial'
  const left = r.brief.quantity - c.runs.reduce((n, x) => n + x.units, 0)
  const [requested, setUnits] = useState<number>()
  const units = Math.min(requested ?? left, left)
  const q = r.quote
  const last = c.payments.at(-1)
  const price = (n: number) => money(n, q.currency)
  const act = async (action: string, extra: object = {}) => {
    const result = await send({ action, id: c.id, revision: r.number, ...extra })
    if (result) {
      setAccept(false)
      setNote('')
      setUnits(undefined)
      if (result.replayed) notify('Already processed. No duplicate charge.')
      if (result.url) window.location.assign(result.url)
    }
  }
  const pay = (result: 'success' | 'failed') =>
    act('pay', { result, accepted: accept, event: crypto.randomUUID() })
  const feedback = (
    <label>
      Feedback
      <textarea value={note} maxLength={1500} onChange={(e) => setNote(e.target.value)} />
    </label>
  )
  const ready = s?.buyer && s?.artist
  return (
    <section className="page order">
      <p className="eyebrow">
        Test order #{c.id.slice(0, 6)} · {buyer ? 'Designer' : 'Artist'}
      </p>
      <div className="between">
        <h1>{status(c)}</h1>
        {pagesBase && (
          <button
            className="btn secondary"
            disabled={pending}
            onClick={() => send({ action: 'demo', id: buyer ? c.artist : c.buyer })}
          >
            {buyer ? 'Switch to artist' : 'Switch to designer'}
          </button>
        )}
      </div>
      <div className="detail">
        <div>
          <Proof w={w} l={r.look} />
          <Terms w={w} scope={r.look.scope} fee={q.fee} />
          {c.revisions.slice(0, -1).map((v) => (
            <details key={v.number}>
              <summary>
                Past revision {v.number} · {v.status}
              </summary>
              <Proof w={w} l={v.look} />
              <Details r={v} />
            </details>
          ))}
        </div>
        <div>
          <Details r={r} />
          <fieldset disabled={pending}>
            {!l &&
              (!w.listed ? (
                <p>Offer withdrawn. Request the current version instead.</p>
              ) : r.status === 'Submitted' ? (
                buyer ? (
                  <p>Waiting for {w.maker.name} to review this exact design.</p>
                ) : (
                  <>
                    {feedback}
                    <div className="row">
                      <button
                        className="btn"
                        onClick={() => act('decide', { decision: 'Approved', note })}
                      >
                        Approve request
                      </button>
                      <button
                        disabled={!note.trim()}
                        onClick={() => act('decide', { decision: 'Changes requested', note })}
                      >
                        Request changes
                      </button>
                      <button onClick={() => act('decide', { decision: 'Declined', note })}>
                        Decline
                      </button>
                    </div>
                  </>
                )
              ) : r.status === 'Changes requested' ? (
                buyer ? (
                  <ButtonLink to={'/studio?revise=' + c.id}>Revise in Studio</ButtonLink>
                ) : (
                  <p>Waiting for the designer to resubmit.</p>
                )
              ) : r.status === 'Declined' ? (
                <p>Closed. No licence issued.</p>
              ) : buyer ? (
                <div className="paper">
                  <h3>Test checkout</h3>
                  <p>Due now: {price(q.price)} for the licence only.</p>
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={accept}
                      onChange={(e) => setAccept(e.target.checked)}
                    />
                    I accept revision {r.number}, artwork v{w.version}, permissions, scope and price
                    above.
                  </label>
                  <div className="row">
                    <button className="btn" disabled={!accept} onClick={() => pay('success')}>
                      Simulate payment
                    </button>
                    <button disabled={!accept} onClick={() => pay('failed')}>
                      Simulate failure
                    </button>
                  </div>
                  {last?.result === 'failed' && (
                    <p role="alert">
                      Test payment failed. No licence or earnings issued. Please retry.
                    </p>
                  )}
                </div>
              ) : (
                <p>Awaiting designer payment.</p>
              ))}
            {l && (
              <>
                <div className="paper">
                  <h3>Test licence & receipt</h3>
                  <p>
                    #{l.receipt} · {price(q.price)} paid {l.date.slice(0, 10)}. Valid until{' '}
                    {l.expires.slice(0, 10)}.
                  </p>
                  <p>
                    Demo designer and {w.maker.name} agreed to revision {r.number}, artwork v
                    {w.version}, and the {r.look.scope} terms above. Changes need a new request.
                  </p>
                  <p>{w.credit}</p>
                  <details>
                    <summary>Payment history</summary>
                    {c.payments.map((p) => (
                      <small key={p.event}>
                        {p.date.slice(0, 10)} · {p.result} · {p.event}
                      </small>
                    ))}
                  </details>
                  <div className="row">
                    <button onClick={() => window.print()}>Print agreement</button>
                    {buyer && (
                      <>
                        <button
                          onClick={() =>
                            act('pay', { result: 'success', accepted: true, event: last!.event })
                          }
                        >
                          Replay test event
                        </button>
                        {!pagesBase && w[r.look.scope].allow.includes('download') && (
                          <button onClick={() => act('ticket')}>Download licensed print</button>
                        )}
                      </>
                    )}
                    {!buyer && (
                      <Link className="underline" href="/workspace">
                        Earnings ledger
                      </Link>
                    )}
                  </div>
                </div>
                {commercial && (
                  <>
                    <h3>Test sample</h3>
                    {!s ? (
                      buyer ? (
                        <button className="btn" onClick={() => act('sample', { accepted: true })}>
                          Accept {price(q.sample)} quote & order sample
                        </button>
                      ) : (
                        <p>Awaiting buyer’s sample order.</p>
                      )
                    ) : (
                      <>
                        <p>
                          {r.brief.sample} sample ordered · {price(q.sample)} · Simulated proof, no
                          shipment.
                        </p>
                        {c.samples.map((x) => (
                          <div className="sample" key={x.version}>
                            <strong>
                              Sample v{x.version} · {x.note}
                            </strong>
                            <p>
                              Designer {x.buyer ? 'approved' : 'pending'} · Artist{' '}
                              {x.artist ? 'approved' : 'pending'}
                            </p>
                          </div>
                        ))}
                        {!c.runs.length && (
                          <>
                            {feedback}
                            <div className="row">
                              <button
                                className="btn"
                                disabled={buyer ? s.buyer : s.artist}
                                onClick={() =>
                                  act('review', { version: s.version, approve: true, note: '' })
                                }
                              >
                                Approve sample v{s.version}
                              </button>
                              <button
                                disabled={!note.trim()}
                                onClick={() =>
                                  act('review', { version: s.version, approve: false, note })
                                }
                              >
                                Request sample change
                              </button>
                            </div>
                          </>
                        )}
                        <h3>Production</h3>
                        {!ready && (
                          <p>
                            Production is locked until both parties approve sample v{s.version}.
                          </p>
                        )}
                        {c.runs.map((run, i) => (
                          <div key={i} className="paper">
                            Run {i + 1} · {run.units} units ·{' '}
                            {price(q.unit * run.units + q.delivery)} · {stages[run.stage]}
                            {run.stage < stages.length - 1 && (
                              <button onClick={() => act('advance', { run: i, stage: run.stage })}>
                                Simulate {stages[run.stage + 1]}
                              </button>
                            )}
                          </div>
                        ))}
                        <p>{left} licensed units remaining.</p>
                        {buyer && left > 0 && (
                          <>
                            <label>
                              Run quantity
                              <input
                                type="number"
                                min="1"
                                max={left}
                                value={units || ''}
                                onChange={(e) => setUnits(+e.target.value)}
                              />
                            </label>
                            <button
                              className="btn"
                              disabled={!ready || units > left || units <= 0}
                              onClick={() =>
                                act('produce', { units, version: s.version, accepted: true })
                              }
                            >
                              {c.runs.length ? 'Reorder' : 'Place test run'} ·{' '}
                              {price(q.unit * units + q.delivery)} incl. delivery
                            </button>
                          </>
                        )}
                      </>
                    )}
                  </>
                )}
              </>
            )}
          </fieldset>
        </div>
      </div>
    </section>
  )
}
