import { DatabaseSync, type SQLInputValue } from 'node:sqlite'
import { mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { z } from 'zod'
import type { Pricing } from './model'
import { createStore } from './store'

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
export { check, Problem, json, uid } from './store'
let db: DatabaseSync
export function database() {
  if (!db) {
    mkdirSync(root, { recursive: true, mode: 0o700 })
    db = new DatabaseSync(join(root, 'seasign.db'))
    db.exec('PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL')
    db.exec(readFileSync(join(process.cwd(), 'lib/migrations/001.sql'), 'utf8'))
    store.initialize()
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

export const store = createStore({ row, rows, run, atomic }, pricing, demo)
export const { session, getWork, orderFor, maySee, load } = store
