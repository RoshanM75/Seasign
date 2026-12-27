// GitHub Pages runs the same commission rules as the Node demo. Each browser
// has its own database. Profile switching is a simulator, never authentication.
import initSqlJs, { type Database } from 'sql.js'
import { update } from 'idb-keyval'
import { z } from 'zod'
import { applyCommand } from './commands'
import {
  browserPricing,
  localPreviews,
  pagesBase,
  text,
  notes,
  regionSchema,
  lookSchema,
  restriction,
  type Data,
  type User,
} from './model'
import { check, createStore, json, uid, type Store } from './store'

const key = pagesBase + ':seasign-v2'
const sessionKey = key + ':profile'
const listeners = new Set<(data: Data) => void>()
let snapshot: Data
let started: Promise<void> | undefined

function connect(db: Database) {
  const rows = (sql: string, ...values: (string | number | null)[]) => {
    const st = db.prepare(sql)
    try {
      st.bind(values)
      const results = []
      while (st.step()) results.push(st.getAsObject())
      return results
    } finally {
      st.free()
    }
  }
  return createStore(
    {
      rows,
      row: (sql, ...values) => rows(sql, ...values)[0],
      run(sql, ...values) {
        db.run(sql, values)
        return { changes: db.getRowsModified() }
      },
      atomic(fn) {
        db.run('BEGIN')
        try {
          const result = fn()
          db.run('COMMIT')
          return result
        } catch (e) {
          db.run('ROLLBACK')
          throw e
        }
      },
    },
    browserPricing,
    true,
  )
}

function legacyList(name: string) {
  try {
    const items = JSON.parse(localStorage.getItem(name) || '[]')
    if (Array.isArray(items)) return items
  } catch {
    /* Ignore unavailable storage and malformed old entries. */
  }
  return []
}

function migrate(store: Store) {
  const { works } = store.load(null)
  for (const id of legacyList('swatches')) {
    if (works.some((w) => w.id === id))
      store.run("INSERT OR IGNORE INTO bookmarks VALUES ('designer',?)", id)
  }
  const project = z.object({ id: z.uuid(), look: lookSchema })
  for (const entry of legacyList(pagesBase + ':seasign-projects-v1').reverse()) {
    const parsed = project.safeParse(entry)
    if (!parsed.success) continue
    const { id, look } = parsed.data
    const work = works.find((w) => w.id === look.work)
    if (work && !restriction(work, look))
      store.run(
        "INSERT OR IGNORE INTO projects VALUES (?,'designer',?,?,NULL)",
        id,
        work.id,
        json(look),
      )
  }
}

function profile(store: Store, id: string): User {
  const row = store.row('SELECT profile,role FROM users WHERE id=?', id)
  check(row, 'Choose a demo profile in Account.')
  return { ...JSON.parse(String(row.profile)), role: row.role }
}

function command(store: Store, me: User | null, payload: object) {
  const { action } = z.object({ action: text }).parse(payload)
  if (action === 'logout') return { me: null, result: { id: '' } }
  if (action === 'demo') {
    const { id } = z.object({ id: text }).parse(payload)
    return { me: profile(store, id), result: { id } }
  }
  if (action === 'register') {
    const fields = z.object({ name: text, location: text, bio: notes }).parse(payload)
    const id = uid()
    const artist = { ...fields, id, demo: true }
    store.run("INSERT INTO users VALUES (?,'artist',?,NULL)", id, json(artist))
    return { me: profile(store, id), result: { id } }
  }
  if (action === 'localPreview') {
    check(me?.role === 'artist')
    const { data, edits } = z
      .object({ data: z.string().startsWith('data:image/'), edits: regionSchema })
      .parse(payload)
    const id = uid()
    store.run('INSERT INTO assets VALUES (?,?,?)', id, me.id, json(edits))
    store.run('INSERT INTO previews VALUES (?,?)', id, data)
    return { me, result: { id } }
  }
  check(action !== 'ticket' && action !== 'share', 'Originals and public links require a server.')
  if (!me && action === 'save') me = profile(store, 'designer')
  const user = me || (action === 'bookmark' ? profile(store, 'designer') : null)
  check(user, 'Select a demo profile to continue.')
  return { me, result: applyCommand(payload, user, store) }
}

const runtime = Promise.all([
  initSqlJs({ locateFile: () => pagesBase + '/sql-wasm-browser.wasm' }),
  fetch(pagesBase + '/schema.txt').then(async (r) => {
    check(r.ok, 'Could not load the demo database.')
    return r.text()
  }),
])

async function transact(payload?: object) {
  const [SQL, schema] = await runtime
  const reset = payload && 'action' in payload && payload.action === 'reset'
  let next!: Data
  let result: { id: string } = { id: '' }
  const images = new Map<string, string>()
  // IndexedDB serializes this read/modify/write across tabs, including
  // optimistic revision checks. Never publish a snapshot before it commits.
  await update<Uint8Array>(key, (previous) => {
    const bytes = reset ? undefined : previous
    const db = new SQL.Database(bytes)
    try {
      db.run('PRAGMA foreign_keys=ON')
      const store = connect(db)
      if (!bytes) {
        db.run(
          schema +
            '\nCREATE TABLE previews(asset TEXT PRIMARY KEY REFERENCES assets, data TEXT NOT NULL);',
        )
        store.initialize()
        if (!reset) migrate(store)
      }
      const id = sessionStorage.getItem(sessionKey)
      let me =
        bytes && id && store.row('SELECT id FROM users WHERE id=?', id) ? profile(store, id) : null
      if (payload && !reset) {
        const changed = command(store, me, payload)
        me = changed.me
        result = changed.result
      }
      next = store.load(me)
      if (!me) {
        const designer = store.load(profile(store, 'designer'))
        next.saved = designer.saved
        next.projects = designer.projects
      }
      // Include demo studios with no listed art in the profile picker.
      next.artists = store
        .rows("SELECT profile FROM users WHERE role='artist'")
        .map((a) => JSON.parse(String(a.profile)))
      for (const row of store.rows('SELECT asset,data FROM previews'))
        images.set(String(row.asset), String(row.data))
      for (const row of store.rows('SELECT id,asset FROM works WHERE id!=asset')) {
        const asset = String(row.asset)
        images.set(String(row.id), images.get(asset) || pagesBase + '/media/' + asset + '.webp')
      }
      return bytes && !payload ? bytes : db.export()
    } finally {
      db.close()
    }
  })
  if (reset) {
    for (const name of Object.keys(sessionStorage)) {
      if (name.startsWith(pagesBase + 'studio:') || name.startsWith(pagesBase + 'draft:'))
        sessionStorage.removeItem(name)
    }
  }
  if (next.me) sessionStorage.setItem(sessionKey, next.me.id)
  else sessionStorage.removeItem(sessionKey)
  localPreviews.clear()
  images.forEach((url, id) => localPreviews.set(id, url))
  snapshot = next
  listeners.forEach((fn) => fn(next))
  return result
}

export function init() {
  return (started ??= transact().then(() => {}))
}
export function subscribe(fn: (data: Data) => void) {
  listeners.add(fn)
  fn(snapshot)
  return () => {
    listeners.delete(fn)
  }
}
export async function postLocal(payload: object) {
  await init()
  try {
    return await transact(payload)
  } catch (e) {
    if (e instanceof z.ZodError) throw Error('Check all required fields and try again.')
    throw e
  }
}
