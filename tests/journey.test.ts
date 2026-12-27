import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { initial, emptyRegion, type Brief, type User } from '../lib/model'

const root = mkdtempSync(join(process.cwd(), '.data-test-'))
process.env.SEASIGN_DATA = root
process.env.XDG_CACHE_HOME = root
const environment = Promise.all([
  import('../lib/db'),
  import('../lib/actions'),
  import('../lib/media'),
])
after(async () => {
  ;(await environment)[0].database().close()
  rmSync(root, { recursive: true, force: true })
})
const brief: Brief = {
  quantity: 24,
  territory: 'Singapore',
  months: 12,
  use: 'Summer scarves',
  changes: '',
  sample: 'Garment',
  method: 'Digital print',
}
async function setup() {
  const [db, { actionFor, signIn }, files] = await environment
  const login = (id: string) => db.session(signIn({ action: 'demo', id }).token)!
  const designer = login('designer'),
    artist = login('studio-03'),
    other = login('field-notes')
  const send = (user: User, action: string, fields: object = {}) =>
    actionFor({ ...fields, action }, user)
  const look = { ...initial(db.getWork('tide')), scale: 121, x: 22 }
  const project = send(designer, 'save', { look }).id
  const id = send(designer, 'submit', { project, brief }).id
  const act = (user: User, action: string, fields: object = {}) =>
    send(user, action, { id, revision: 1, ...fields })
  return { db, files, send, designer, artist, other, look, project, id, act }
}
test('immutable artwork, request revision, idempotent payment, ledger, payout and production gates', async () => {
  const { db, send, designer, artist, other, look, project, id, act } = await setup()
  const order = () => db.orderFor(id, designer)
  const count = (table: string) => db.row('SELECT COUNT(*) n FROM ' + table)?.n
  assert.deepEqual(db.load(designer).projects.find((p) => p.id === project)?.look, look)
  assert.throws(() => send(designer, 'save', { look: { ...look, palette: 'Ocean' } }))
  assert.throws(() => send(designer, 'save', { look: { ...look, angle: 12 } }))
  assert.throws(() => send(designer, 'share', { id: project, enable: true }))
  assert.throws(() => act(other, 'decide', { decision: 'Approved', note: '' }))
  assert.throws(() => act(designer, 'decide', { decision: 'Approved', note: '' }))
  assert.throws(() =>
    send(designer, 'submit', { project, brief: { ...brief, method: 'Screen print' } }),
  )
  const event = { event: 'test_1', accepted: true, result: 'success' }
  assert.throws(() => act(designer, 'pay', event))
  act(artist, 'decide', { decision: 'Changes requested', note: 'Shift left.' })
  send(designer, 'save', { id: project, look: { ...look, x: -12 } })
  assert.equal(order().revisions[0].look.x, 22)
  act(designer, 'submit', { project, brief })
  assert.equal(order().revisions[1].look.x, -12)
  assert.throws(() => act(artist, 'decide', { decision: 'Approved', note: '' }))
  const rev = (user: User, action: string, args: object) =>
    act(user, action, { revision: 2, ...args })
  rev(artist, 'decide', { decision: 'Approved', note: 'OK' })
  assert.throws(() => act(designer, 'pay', event))
  rev(designer, 'pay', { ...event, result: 'failed', event: 'test_0' })
  assert.equal(order().licence, undefined)
  assert.equal(count('earnings'), 0)
  assert.equal(count('licences'), 0)
  rev(designer, 'pay', event)
  rev(designer, 'pay', event)
  assert.throws(() => rev(designer, 'pay', { ...event, event: 'second' }))
  assert.throws(() => rev(designer, 'ticket', {}))
  assert.equal(count('licences'), 1)
  assert.equal(count('earnings'), 1)
  assert.deepEqual(
    { ...db.row('SELECT net,fee,currency,paid FROM earnings') },
    { net: 9000, fee: 1000, currency: 'SGD', paid: null },
  )
  rev(artist, 'payout', {})
  assert.throws(() => rev(artist, 'payout', {}))
  assert.equal(db.row('SELECT sum(net) n FROM earnings WHERE paid IS NOT NULL')?.n, 9000)
  rev(designer, 'sample', { accepted: true })
  const approve = { version: 1, approve: true, note: '' }
  rev(designer, 'review', approve)
  const run = { version: 1, units: 24, accepted: true }
  assert.throws(() => rev(designer, 'produce', run))
  rev(artist, 'review', { ...approve, approve: false, note: 'Wider seam' })
  assert.equal(order().samples[1].buyer, false)
  assert.throws(() => rev(designer, 'review', approve))
  rev(artist, 'review', { ...approve, version: 2 })
  assert.throws(() => rev(designer, 'produce', { ...run, version: 2 }))
  rev(designer, 'review', { ...approve, version: 2 })
  assert.throws(() => rev(designer, 'produce', run))
  rev(designer, 'produce', { ...run, version: 2 })
  assert.throws(() => rev(designer, 'produce', { ...run, version: 2, units: 1 }))
  rev(artist, 'advance', { run: 0, stage: 0 })
  assert.equal(order().runs[0].stage, 1)
  assert.equal(count('earnings'), 1)
})
test('separate licence allows a reorder within the remaining units', async () => {
  const { db, artist, designer, act, id } = await setup()
  act(artist, 'decide', { decision: 'Approved', note: '' })
  act(designer, 'pay', { accepted: true, event: 'second_licence', result: 'success' })
  act(designer, 'sample', { accepted: true })
  for (const user of [artist, designer])
    act(user, 'review', { version: 1, approve: true, note: '' })
  for (const units of [10, 14]) act(designer, 'produce', { accepted: true, version: 1, units })
  assert.deepEqual(
    db.orderFor(id, artist).runs.map((x) => x.units),
    [10, 14],
  )
})
test('view-only and declined work cannot proceed; shares are revocable', async () => {
  const { db, artist, designer, send, act } = await setup()
  assert.throws(() => send(designer, 'save', { look: initial(db.getWork('check')) }))
  act(artist, 'decide', { decision: 'Declined', note: 'No' })
  assert.throws(() =>
    act(designer, 'pay', { event: 'declined', accepted: true, result: 'success' }),
  )
  const id = send(designer, 'save', { look: initial(db.getWork('ember')) }).id
  const share = send(designer, 'share', { id, enable: true })
  assert.ok('key' in share && typeof share.key === 'string')
  assert.equal(db.load(null, share.key).share?.work, 'ember')
  send(designer, 'share', { id, enable: false })
  assert.equal(db.load(null, share.key).share, undefined)
})
test('private upload, preview, short-lived single-use deliverable and preserved agreement', async () => {
  const { db, files, designer, artist, send, other } = await setup()
  const bytes = readFileSync('demo-assets/ember-print.webp')
  const { id: asset } = await files.upload(new File([bytes], 'test.webp'), emptyRegion, artist)
  const original = new URLSearchParams('type=original')
  assert.deepEqual((await files.media(asset, original, artist)).data, bytes)
  await assert.rejects(files.media(asset, new URLSearchParams(), designer))
  const w = db.getWork('tide')
  const info = {
    ...w,
    title: 'My design',
    commercial: { ...w.commercial, allow: [...w.commercial.allow, 'download'] },
  }
  assert.throws(() => send(other, 'publish', { info, asset, confirmed: true }))
  const work = send(artist, 'publish', { info, asset, confirmed: true }).id
  await assert.rejects(files.media(work, original, designer))
  await assert.rejects(files.media(work, original, other))
  const preview = (await files.media(work, new URLSearchParams(), null)).data
  assert.notDeepEqual(preview, bytes)
  const project = send(designer, 'save', { look: initial(db.getWork(work)) }).id
  const id = send(designer, 'submit', { project, brief }).id
  send(artist, 'decide', { id, revision: 1, decision: 'Approved', note: '' })
  send(designer, 'pay', { id, revision: 1, event: 'download', result: 'success', accepted: true })
  const ticket = send(designer, 'ticket', { id, revision: 1 })
  assert.ok('url' in ticket && typeof ticket.url === 'string')
  const search = new URL(ticket.url, 'http://test.local').searchParams
  await assert.rejects(files.media(work, search, other))
  assert.notDeepEqual((await files.media(work, search, designer)).data, preview)
  await assert.rejects(files.media(work, search, designer))
  const next = send(artist, 'publish', {
    id: work,
    info: { ...info, commercial: { ...info.commercial, price: 400 } },
    confirmed: true,
  }).id
  assert.equal(db.getWork(next).version, 2)
  assert.equal(db.orderFor(id, artist).revisions[0].quote.price, 10000)
  assert.equal(db.getWork(work).listed, false)
  assert.throws(() => send(designer, 'submit', { project, brief }))
  await assert.rejects(files.media(work, new URLSearchParams(), null))
  send(artist, 'unpublish', { id: next })
  await assert.rejects(files.media(next, new URLSearchParams(), null))
})
