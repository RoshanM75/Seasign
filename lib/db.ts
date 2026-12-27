import { DatabaseSync, type SQLInputValue } from 'node:sqlite'
import { mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { seed, studios } from './seed'
import type { User, Data, Work, Artist, Commission, Look, Message, Project, Pricing } from './model'

export const demo = process.env.NODE_ENV !== 'production' || process.env.SEASIGN_DEMO === '1'
export const root = process.env.SEASIGN_DATA || join(process.cwd(), '.data', demo ? 'demo' : 'live')
const number = (key: string, fallback: number, max = 10000000) =>
  z.coerce
    .number()
    .int()
    .min(0)
    .max(max)
    .parse(process.env[key] ?? fallback)
export const pricing: Pricing = {
  currency: z
    .string()
    .regex(/^[A-Z]{3}$/)
    .parse(process.env.SEASIGN_CURRENCY || 'SGD'),
  feeBps: number('SEASIGN_FEE_BPS', 1000, 10000),
  sample: number('SEASIGN_SAMPLE', 3500),
  unit: number('SEASIGN_UNIT', 1800),
  delivery: number('SEASIGN_DELIVERY', 1200),
  payoutDays: number('SEASIGN_PAYOUT_DAYS', 7, 365),
}
export const uid = () => randomUUID()
export const json = JSON.stringify
export class Problem extends Error {
  constructor(
    message: string,
    readonly status = 403,
  ) {
    super(message)
  }
}
export function check(
  ok: unknown,
  message = 'This action is not permitted.',
  status = 403,
): asserts ok {
  if (!ok) throw new Problem(message, status)
}
let db: DatabaseSync
export function database() {
  if (!db) {
    mkdirSync(root, { recursive: true, mode: 0o700 })
    db = new DatabaseSync(join(root, 'seasign.db'))
    db.exec('PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL')
    db.exec(readFileSync(join(process.cwd(), 'lib/migrations/001.sql'), 'utf8'))
    if (demo)
      atomic(() => {
        for (const artist of studios)
          run('INSERT OR IGNORE INTO users VALUES (?,?,?,NULL)', artist.id, 'artist', json(artist))
        run(
          "INSERT OR IGNORE INTO users VALUES ('designer','designer',?,NULL)",
          json({
            id: 'designer',
            name: 'Demo designer',
            location: 'Singapore',
            bio: '',
            demo: true,
          }),
        )
        for (const w of seed(pricing.currency))
          run(
            'INSERT OR IGNORE INTO works VALUES (?,?,?,?,?,?,?)',
            w.id,
            w.series,
            1,
            w.maker.id,
            w.id,
            1,
            json(w),
          )
      })
  }
  return db
}
export const row = (sql: string, ...values: SQLInputValue[]) =>
  database()
    .prepare(sql)
    .get(...values)
export const rows = (sql: string, ...values: SQLInputValue[]) =>
  database()
    .prepare(sql)
    .all(...values)
export const run = (sql: string, ...values: SQLInputValue[]) =>
  database()
    .prepare(sql)
    .run(...values)
export function atomic<T>(fn: () => T) {
  database().exec('BEGIN IMMEDIATE')
  try {
    const result = fn()
    db.exec('COMMIT')
    return result
  } catch (e) {
    db.exec('ROLLBACK')
    throw e
  }
}
export function session(token = ''): User | null {
  const u = row(
    'SELECT profile,role FROM users JOIN sessions ON user=users.id WHERE token=? AND expires>?',
    token,
    Date.now(),
  )
  return u ? { ...JSON.parse(String(u.profile)), role: u.role } : null
}
export function getWork(id: string): Work {
  const r = row('SELECT * FROM works WHERE id=?', id)
  check(r, 'Artwork unavailable.', 404)
  return { ...JSON.parse(String(r.body)), listed: !!r.listed }
}
export function orderFor(id: string, user: User): Commission {
  const r = row(
    'SELECT body FROM commissions WHERE id=? AND (buyer=? OR artist=?)',
    id,
    user.id,
    user.id,
  )
  check(r, 'Order unavailable.', 404)
  return JSON.parse(String(r.body))
}
export function maySee(id: string, me: User | null) {
  const u = me?.id ?? ''
  return row(
    'SELECT id FROM works WHERE id=? AND (listed=1 OR owner=? OR id IN (SELECT work FROM commissions WHERE buyer=?))',
    id,
    u,
    u,
  )
}
export function load(me: User | null, share?: string): Data {
  const u = me?.id ?? ''
  const works: Work[] = rows(
    'SELECT id FROM works WHERE listed=1 OR owner=? OR id IN (SELECT work FROM commissions WHERE buyer=?) ORDER BY rowid',
    u,
    u,
  ).map((r) => getWork(String(r.id)))
  const artists: Artist[] = rows(
    "SELECT profile FROM users WHERE role='artist' AND (id IN (SELECT owner FROM works WHERE listed=1) OR id=?)",
    u,
  ).map((r) => JSON.parse(String(r.profile)))
  const saved = rows('SELECT work FROM bookmarks WHERE user=?', u).map((r) => String(r.work))
  const projects: Project[] = rows(
    'SELECT * FROM projects WHERE buyer=? ORDER BY rowid DESC',
    u,
  ).map((r) => ({
    id: String(r.id),
    look: JSON.parse(String(r.look)),
    shared: r.share ? String(r.share) : undefined,
  }))
  const orders: Commission[] = rows(
    'SELECT body FROM commissions WHERE buyer=? OR artist=? ORDER BY rowid DESC',
    u,
    u,
  ).map((r) => JSON.parse(String(r.body)))
  const messages: Message[] = rows(
    'SELECT body FROM messages WHERE sender=? OR artist=? ORDER BY rowid DESC',
    u,
    u,
  ).map((r) => JSON.parse(String(r.body)))
  const shared =
    share &&
    row(
      'SELECT look FROM projects JOIN works ON works.id=projects.work WHERE share=? AND listed=1',
      share,
    )
  return {
    demo,
    me,
    works,
    artists,
    saved,
    projects,
    orders,
    messages,
    pricing,
    share: shared ? (JSON.parse(String(shared.look)) as Look) : undefined,
  }
}
