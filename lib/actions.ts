import { z } from 'zod'
import { scryptSync, timingSafeEqual } from 'node:crypto'
import { row, run, uid, check, store, demo, json } from './db'
import { applyCommand } from './commands'
import { text, notes, type User } from './model'
export const actionFor = (input: unknown, user: User) => applyCommand(input, user, store)
const password = z.string().min(8).max(128)
const join = z.object({
  action: z.literal('register'),
  name: text,
  location: text,
  bio: notes,
  password,
})
export function signIn(input: unknown) {
  check(demo)
  const data = z
    .discriminatedUnion('action', [
      join,
      z.object({ action: z.literal('login'), id: text, password }),
      z.object({ action: z.literal('demo'), id: text }),
    ])
    .parse(input)
  const id = data.action === 'register' ? uid() : data.id
  if (data.action === 'register') {
    const profile = { id, name: data.name, location: data.location, bio: data.bio, demo: false }
    run(
      "INSERT INTO users VALUES (?,'artist',?,?)",
      id,
      json(profile),
      scryptSync(data.password, id, 64).toString('hex'),
    )
  } else {
    const u = row('SELECT * FROM users WHERE id=?', id)
    if (data.action === 'demo') check(u && u.password === null)
    else
      check(
        u &&
          u.password &&
          timingSafeEqual(
            scryptSync(data.password, id, 64),
            Buffer.from(String(u.password), 'hex'),
          ),
        'Check your artist ID and password.',
      )
  }
  const token = uid()
  run('INSERT INTO sessions VALUES (?,?,?)', token, id, Date.now() + 7 * 86400000)
  return { token, id }
}
