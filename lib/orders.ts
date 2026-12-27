import { z } from 'zod'
import { check, uid, json, type Store } from './store'
import {
  lookSchema,
  briefSchema,
  restriction,
  text,
  notes,
  stages,
  feeFor,
  type User,
  type Commission,
  type Revision,
  type Look,
} from './model'

export const orderAction = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('submit'),
    project: text,
    expected: lookSchema.optional(),
    brief: briefSchema,
    id: text.optional(),
    revision: z.int().optional(),
  }),
  z.object({
    action: z.literal('decide'),
    decision: z.enum(['Approved', 'Declined', 'Changes requested']),
    note: z.string().max(1500),
  }),
  z.object({
    action: z.literal('pay'),
    accepted: z.literal(true),
    result: z.enum(['success', 'failed']),
    event: text,
  }),
  z.object({ action: z.literal('payout') }),
  z.object({ action: z.literal('sample'), accepted: z.literal(true) }),
  z.object({
    action: z.literal('review'),
    version: z.int(),
    approve: z.boolean(),
    note: z.string().max(1500),
  }),
  z.object({
    action: z.literal('produce'),
    version: z.int(),
    units: z.int().positive(),
    accepted: z.literal(true),
  }),
  z.object({
    action: z.literal('advance'),
    run: z.int().nonnegative(),
    stage: z.int().nonnegative(),
  }),
  z.object({ action: z.literal('ticket') }),
])
const now = () => new Date().toISOString()
type Action = z.infer<typeof orderAction>
function submit(a: Extract<Action, { action: 'submit' }>, user: User, store: Store) {
  const { row, run, getWork, orderFor, pricing } = store
  check(user.role === 'designer')
  const project = row('SELECT * FROM projects WHERE id=? AND buyer=?', a.project, user.id)
  check(project, 'Save your own design first.')
  const look: Look = JSON.parse(String(project.look))
  check(
    !a.expected || json(a.expected) === json(look),
    'The saved design changed. Reopen it to review the new version.',
    409,
  )
  const w = getWork(look.work)
  check(w.listed && !restriction(w, look), 'Choose a current, permitted work.')
  check(
    a.brief.method === 'Digital print',
    'This test workshop supports digital printing only. Choose digital print or ask the artist about a different method.',
    400,
  )
  if (look.scope === 'personal')
    check(a.brief.quantity === 1, 'Personal use covers one study.', 400)
  const c: Commission = a.id
    ? orderFor(a.id, user)
    : {
        id: uid(),
        project: a.project,
        buyer: user.id,
        artist: w.maker.id,
        work: w.id,
        revisions: [],
        payments: [],
        samples: [],
        runs: [],
      }
  if (a.id) {
    const last = c.revisions.at(-1)!
    check(
      c.work === w.id &&
        c.buyer === user.id &&
        !c.licence &&
        last.status === 'Changes requested' &&
        last.number === a.revision,
      'This version cannot be revised.',
    )
  }
  const price = w[look.scope].price
  check(w.currency === pricing.currency, 'Ask the artist to update the quote currency.')
  const r: Revision = {
    number: c.revisions.length + 1,
    look,
    brief: a.brief,
    created: now(),
    quote: { ...pricing, price, fee: feeFor(price, pricing.feeBps) },
    status: 'Submitted',
    note: '',
  }
  c.revisions.push(r)
  c.project = a.project
  run(
    'INSERT INTO commissions VALUES (?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET body=excluded.body,project=excluded.project',
    c.id,
    user.id,
    w.maker.id,
    w.id,
    a.project,
    json(c),
  )
  return { id: c.id }
}
// Called inside one immediate transaction. All charges and fulfilment events are local simulations.
export function orderActionFor(input: unknown, user: User, store: Store) {
  const { row, run, getWork, orderFor } = store
  const a = orderAction.parse(input)
  if (a.action === 'submit') return submit(a, user, store)
  const { id, revision } = z.object({ id: text, revision: z.int() }).parse(input)
  const c = orderFor(id, user)
  const buyer = c.buyer === user.id && user.role === 'designer'
  const artist = c.artist === user.id && user.role === 'artist'
  const r = c.revisions.at(-1)!
  const w = getWork(c.work)
  const q = r.quote
  check(r.number === revision, 'Outdated request. Refresh and review the latest version.', 409)
  check(!restriction(w, r.look) && w.maker.id === c.artist)
  const commercial = r.look.scope === 'commercial'
  const l = c.licence
  const live =
    l && l.revision === r.number && Date.parse(l.expires) > Date.now() && r.status === 'Approved'
  const sample = c.samples.at(-1)
  switch (a.action) {
    case 'decide':
      check(artist && r.status === 'Submitted' && !l && w.listed)
      if (a.decision === 'Changes requested') notes.parse(a.note)
      r.note = a.note
      r.status = a.decision
      r.decided = now()
      break
    case 'pay': {
      check(buyer && r.status === 'Approved')
      const seen = row('SELECT * FROM payments WHERE event=?', a.event)
      if (seen) {
        check(seen.commission === id && seen.result === a.result, 'Event conflict.', 409)
        return { id, replayed: true }
      }
      check(!l && w.listed, 'Already licensed or no longer on offer.')
      run('INSERT INTO payments VALUES (?,?,?,?,?)', a.event, id, a.result, q.price, q.currency)
      c.payments.push({ event: a.event, date: now(), result: a.result })
      if (a.result === 'success') {
        const expires = new Date()
        const day = expires.getUTCDate()
        expires.setUTCMonth(expires.getUTCMonth() + r.brief.months + 1, 0)
        expires.setUTCDate(Math.min(day, expires.getUTCDate()))
        c.licence = {
          receipt: uid(),
          date: now(),
          expires: expires.toISOString(),
          revision: r.number,
        }
        run(
          'INSERT INTO licences VALUES (?,?,?,?)',
          c.licence.receipt,
          id,
          a.event,
          json({ revision: r, work: w, licence: c.licence, buyer: c.buyer }),
        )
        run(
          'INSERT INTO earnings VALUES (?,?,?,?,?,NULL)',
          c.licence.receipt,
          c.artist,
          q.price - q.fee,
          q.fee,
          q.currency,
        )
      }
      break
    }
    case 'payout':
      check(artist && l && !l.paidOut)
      l.paidOut = now()
      check(
        run('UPDATE earnings SET paid=? WHERE receipt=? AND paid IS NULL', l.paidOut, l.receipt)
          .changes === 1,
      )
      break
    case 'ticket': {
      check(
        buyer && l && live && w[r.look.scope].allow.includes('download'),
        'A paid licence with download permission is required.',
      )
      const token = uid()
      run(
        'INSERT INTO tickets VALUES (?,?,?,?,?)',
        token,
        user.id,
        w.id,
        l.receipt,
        Math.min(Date.now() + 60000, Date.parse(l.expires)),
      )
      return { id, url: '/media/' + w.id + '?ticket=' + token }
    }
    case 'sample':
      check(buyer && live && commercial && !sample)
      c.samples.push({
        version: 1,
        artist: false,
        buyer: false,
        note: 'Initial test proof',
        date: now(),
      })
      break
    case 'review':
      check(
        live &&
          commercial &&
          sample &&
          sample.version === a.version &&
          !c.runs.length &&
          (buyer || artist),
        'Check the current sample version.',
      )
      if (a.approve) sample[buyer ? 'buyer' : 'artist'] = true
      else
        c.samples.push({
          version: sample.version + 1,
          artist: false,
          buyer: false,
          note: notes.parse(a.note),
          date: now(),
        })
      break
    case 'produce':
      check(
        buyer &&
          commercial &&
          live &&
          sample &&
          sample.version === a.version &&
          sample.artist &&
          sample.buyer,
        'Both parties must approve this sample.',
      )
      check(
        c.runs.reduce((n, x) => n + x.units, 0) + a.units <= r.brief.quantity,
        'Quantity exceeds this licence.',
        409,
      )
      c.runs.push({ units: a.units, stage: 0, date: now(), sample: a.version })
      break
    case 'advance': {
      const run = c.runs[a.run]
      check((buyer || artist) && l && run && run.stage === a.stage && run.stage < stages.length - 1)
      run.stage++
      break
    }
  }
  run('UPDATE commissions SET body=? WHERE id=?', json(c), id)
  return { id }
}
