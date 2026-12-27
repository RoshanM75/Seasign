import { z } from 'zod'
import { scryptSync, timingSafeEqual } from 'node:crypto'
import { row, run, uid, check, getWork, atomic, pricing, demo, json } from './db'
import {
  lookSchema,
  description,
  restriction,
  text,
  notes,
  allowed,
  type User,
  type Work,
  type Message,
  type Project,
} from './model'
import { orderActionFor } from './orders'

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
function owner(w: Work, user: User) {
  check(user.role === 'artist' && w.maker.id === user.id)
}
export function actionFor(input: unknown, user: User) {
  check(demo)
  const { action } = z.object({ action: text }).parse(input)
  return atomic(() => {
    switch (action) {
      case 'save': {
        check(user.role === 'designer')
        const { look, id } = z.object({ look: lookSchema, id: text.optional() }).parse(input)
        const work = getWork(look.work)
        const error = restriction(work, look)
        check(work.listed && !error, error || 'This version is no longer listed.')
        const project = id || uid()
        if (id)
          check(
            run(
              'UPDATE projects SET work=?,look=?,share=NULL WHERE id=? AND buyer=?',
              work.id,
              json(look),
              id,
              user.id,
            ).changes === 1,
          )
        else
          run('INSERT INTO projects VALUES (?,?,?,?,NULL)', project, user.id, work.id, json(look))
        return { id: project }
      }
      case 'share': {
        const { id, enable } = z.object({ id: text, enable: z.boolean() }).parse(input)
        const p = row('SELECT * FROM projects WHERE id=? AND buyer=?', id, user.id)
        check(p && user.role === 'designer')
        const look: Project['look'] = JSON.parse(String(p.look)),
          w = getWork(look.work)
        check(!enable || (w.listed && !restriction(w, look) && allowed(w, look.scope, 'share')))
        const key = enable ? uid() : null
        run('UPDATE projects SET share=? WHERE id=?', key, id)
        return { id, key }
      }
      case 'bookmark': {
        const { id, enable } = z.object({ id: text, enable: z.boolean() }).parse(input)
        if (enable) {
          check(getWork(id).listed)
          run('INSERT OR IGNORE INTO bookmarks VALUES (?,?)', user.id, id)
        } else run('DELETE FROM bookmarks WHERE user=? AND work=?', user.id, id)
        return { id }
      }
      case 'unpublish': {
        const { id } = z.object({ id: text }).parse(input)
        owner(getWork(id), user)
        run('UPDATE works SET listed=0 WHERE id=?', id)
        run('UPDATE projects SET share=NULL WHERE work=?', id)
        return { id }
      }
      case 'publish': {
        check(user.role === 'artist')
        const a = z
          .object({
            id: text.optional(),
            asset: text.optional(),
            info: description,
            confirmed: z.literal(true),
          })
          .parse(input)
        const detail = a.info.detail
        if (detail?.guidance)
          check(
            detail.reviewed &&
              detail.reviewed <= new Date().toISOString().slice(0, 10) &&
              detail.source.trim(),
            'Include a public source and review date with practitioner guidance.',
            400,
          )
        const previous = a.id ? getWork(a.id) : null
        if (previous) owner(previous, user)
        if (a.asset) check(row('SELECT owner FROM assets WHERE id=? AND owner=?', a.asset, user.id))
        const asset =
          a.asset || (previous && row('SELECT asset FROM works WHERE id=?', previous.id)?.asset)
        check(asset, 'Upload a scan first.')
        check(
          !a.info.personal.allow.includes('commercial'),
          'Commercial use belongs in commercial terms.',
          400,
        )
        check(
          !a.info.commercial.allow.includes('preview') ||
            a.info.commercial.allow.includes('commercial'),
          'Select commercial production or disable commercial previews.',
          400,
        )
        const id = uid(),
          series = previous?.series || id,
          version = (previous?.version ?? 0) + 1
        if (previous) {
          check(
            !row('SELECT id FROM works WHERE series=? AND version>=?', series, version),
            'Please edit the latest version.',
            409,
          )
          run('UPDATE works SET listed=0 WHERE id=?', previous.id)
          run('UPDATE projects SET share=NULL WHERE work=?', previous.id)
        }
        const { id: makerId, name, location, bio, demo } = user
        const w: Work = {
          ...a.info,
          id,
          series,
          version,
          listed: true,
          study: !!previous?.study && !a.asset,
          maker: { id: makerId, name, location, bio, demo },
          currency: pricing.currency,
        }
        run(
          'INSERT INTO works VALUES (?,?,?,?,?,?,?)',
          id,
          series,
          version,
          user.id,
          asset,
          1,
          json(w),
        )
        return { id }
      }
      case 'message': {
        const { kind, artist, message, work } = z
          .object({
            kind: z.enum(['Misuse', 'Custom work']),
            artist: text,
            message: notes,
            work: text.optional(),
          })
          .parse(input)
        check(row("SELECT id FROM users WHERE role='artist' AND id=?", artist))
        if (kind === 'Misuse')
          check(
            user.role === 'artist' &&
              user.id === artist &&
              work &&
              getWork(work).maker.id === artist,
          )
        else
          check(
            user.role === 'designer' &&
              (!work || (getWork(work).listed && getWork(work).maker.id === artist)),
          )
        const m: Message = {
          id: uid(),
          artist,
          sender: user.id,
          kind,
          message,
          work,
          status: 'Submitted',
        }
        run('INSERT INTO messages VALUES (?,?,?,?)', m.id, artist, user.id, json(m))
        return { id: m.id }
      }
      case 'status': {
        const { id, status } = z
          .object({ id: text, status: z.enum(['Reviewing', 'Closed']) })
          .parse(input)
        const m = row('SELECT body FROM messages WHERE id=? AND artist=?', id, user.id)
        check(m)
        run(
          'UPDATE messages SET body=? WHERE id=?',
          json({ ...JSON.parse(String(m.body)), status }),
          id,
        )
        return { id }
      }
      default:
        return orderActionFor(input, user)
    }
  })
}
