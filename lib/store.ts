import { seed, studios } from './seed'
import type { User, Data, Work, Artist, Commission, Look, Message, Project, Pricing } from './model'
type Params = (string | number | null)[]
type Row = Record<string, string | number | null | bigint | Uint8Array>
interface Adapter {
  row(sql: string, ...values: Params): Row | undefined
  rows(sql: string, ...values: Params): Row[]
  run(sql: string, ...values: Params): { changes: number | bigint }
  atomic<T>(fn: () => T): T
}
export const uid = () => crypto.randomUUID()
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

export type Store = ReturnType<typeof createStore>
export function createStore(adapter: Adapter, pricing: Pricing, demo: boolean) {
  const { row, rows, run, atomic } = adapter
  function initialize() {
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
  function session(token = ''): User | null {
    const u = row(
      'SELECT profile,role FROM users JOIN sessions ON user=users.id WHERE token=? AND expires>?',
      token,
      Date.now(),
    )
    return u ? { ...JSON.parse(String(u.profile)), role: u.role } : null
  }
  function getWork(id: string): Work {
    const r = row('SELECT * FROM works WHERE id=?', id)
    check(r, 'Artwork unavailable.', 404)
    return { ...JSON.parse(String(r.body)), listed: !!r.listed }
  }
  function orderFor(id: string, user: User): Commission {
    const r = row(
      'SELECT body FROM commissions WHERE id=? AND (buyer=? OR artist=?)',
      id,
      user.id,
      user.id,
    )
    check(r, 'Order unavailable.', 404)
    return JSON.parse(String(r.body))
  }
  function maySee(id: string, me: User | null) {
    const u = me?.id ?? ''
    return row(
      'SELECT id FROM works WHERE id=? AND (listed=1 OR owner=? OR id IN (SELECT work FROM commissions WHERE buyer=?))',
      id,
      u,
      u,
    )
  }
  function load(me: User | null, share?: string): Data {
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

  return { ...adapter, initialize, pricing, demo, session, getWork, orderFor, maySee, load }
}
