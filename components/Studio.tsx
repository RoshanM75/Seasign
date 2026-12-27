'use client'
import { saveLocal } from './localProjects'
import { useRef, useState, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { Undo2, Redo2, Move, Lock, Box, ArrowRight, RotateCcw } from 'lucide-react'
import {
  pagesBase,
  projectHref,
  initial,
  editable,
  preview,
  allowed,
  garments,
  views,
  palettes,
  restriction,
  type Work,
  type Look,
  type Project,
  type Commission,
  type Audience,
} from '@/lib/model'
import { Credit, Copy, useApp, post, Terms, Empty } from './common'
import { Mannequin, filterFor } from './Mannequin'

const Drape = dynamic(() => import('./Drape'), {
  ssr: false,
  loading: () => <p>Loading fabric…</p>,
})
export function Studio({ id: routeId }: { id?: string }) {
  const { projects, works, orders } = useApp()
  const params = useSearchParams()
  const id = pagesBase ? params.get('project') : routeId
  const project = projects.find((p) => p.id === id)
  const c = orders.find((o) => o.id === params.get('revise'))
  const requested = c?.work || project?.look.work || params.get('work')
  const w = works.find((v) => (!requested || v.id === requested) && v.listed && editable(v))
  if (!w || (id && !project)) return <Empty title="No editable work here" />
  const scope = params.get('scope') as Audience
  const look =
    c?.revisions.at(-1)?.look ||
    project?.look ||
    initial(
      w,
      ['personal', 'commercial'].includes(scope) && allowed(w, scope, 'preview')
        ? scope
        : undefined,
    )
  return <Editor key={JSON.stringify(look)} start={look} project={project} revision={c} />
}
function Editor({
  start,
  project,
  revision,
}: {
  start: Look
  project?: Project
  revision?: Commission
}) {
  const { works, me, projects, notify, send, pending } = useApp()
  const router = useRouter()
  const [history, setHistory] = useState<Look[]>([start])
  const [cursor, step] = useState(0)
  const [mode, setMode] = useState<'2D' | '3D' | 'Tile'>('2D')
  const [tab, setTab] = useState('Adjust')
  const [saving, setSaving] = useState(false)
  const drag = useRef<{ x: number; y: number; look: Look } | null>(null)
  const [numeric, setNumeric] = useState<{ key: string; value: string }>()
  const [moving, setMoving] = useState<Look>()
  const look = moving || history[cursor]
  const w = works.find((v) => v.id === look.work)!
  const can = (key: Parameters<typeof allowed>[2]) => allowed(w, look.scope, key)
  const draftKey = 'studio:' + (project?.id || revision?.id || start.work + start.scope)
  useEffect(() => {
    const raw = sessionStorage.getItem(draftKey)
    if (!project && !revision && raw && me?.role !== 'artist') {
      const l: Look = JSON.parse(raw)
      const work = works.find((w) => w.id === l.work && w.listed)
      if (work && !restriction(work, l)) queueMicrotask(() => setHistory([l]))
    }
  }, [draftKey, me, works, project, revision])
  function edit(patch: Partial<Look>) {
    const next = { ...look, ...patch }
    setHistory([...history.slice(0, cursor + 1), next])
    step(cursor + 1)
    if (!me) sessionStorage.setItem(draftKey, JSON.stringify(next))
  }
  async function save(next = false) {
    setSaving(true)
    try {
      if (pagesBase) {
        const id = project?.id || crypto.randomUUID()
        saveLocal({ id, look }, projects)
        sessionStorage.removeItem(draftKey)
        router.replace(projectHref(id))
        notify('Saved on this browser')
        return
      }
      if (!me) await post({ action: 'demo', id: 'designer' })
      const result = await post({ action: 'save', look, id: revision ? undefined : project?.id })
      sessionStorage.removeItem(draftKey)
      if (revision && next) router.push('/orders/' + revision.id + '/revise?project=' + result.id)
      else if (next) router.push('/orders/new?project=' + result.id)
      else router.replace('/studio/' + result.id)
      router.refresh()
      notify('Project saved')
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Save failed. Please retry.')
    } finally {
      setSaving(false)
    }
  }
  const busy = saving || pending
  const locked = me?.role === 'artist'
  const range = (
    key: 'x' | 'y' | 'angle' | 'scale',
    label: string,
    min: number,
    max: number,
    enable: boolean,
  ) => (
    <label className="adjust">
      {label}
      {!enable && <Lock />}
      <input
        disabled={!enable}
        aria-label={label + ' slider'}
        type="range"
        min={min}
        max={max}
        value={look[key]}
        onChange={(e) => edit({ [key]: Number(e.target.value) })}
      />
      <input
        disabled={!enable}
        aria-label={label}
        type="number"
        min={min}
        max={max}
        value={numeric?.key === key ? numeric.value : look[key]}
        onChange={(e) => {
          const value = e.target.value
          setNumeric({ key, value })
          if (value !== '' && Number(value) >= min && Number(value) <= max)
            edit({ [key]: Number(value) })
        }}
        onBlur={() => setNumeric(undefined)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
        }}
      />
    </label>
  )
  function show3d() {
    if (!document.createElement('canvas').getContext('webgl2')) {
      notify('3D unavailable. All adjustments work in 2D.')
      setMode('2D')
      return
    }
    setMode('3D')
  }
  function changeWork(v: Work) {
    edit(initial(v))
    setMode('2D')
  }
  const tabs = ['Design', 'Adjust', 'Terms']
  return (
    <section className="workbench">
      <div className="bar">
        <h2>Studio</h2>
        <button aria-label="Undo" disabled={!cursor} onClick={() => step(cursor - 1)}>
          <Undo2 />
        </button>
        <button
          aria-label="Redo"
          disabled={cursor === history.length - 1}
          onClick={() => step(cursor + 1)}
        >
          <Redo2 />
        </button>
        <button
          aria-label="Reset"
          title="Reset"
          onClick={() => {
            edit(start)
            setMode('2D')
          }}
        >
          <RotateCcw />
        </button>
        <div className="flex" />
        {pagesBase ? (
          <>
            <Link className="textLink" href="/saved">
              Saved
            </Link>
            <button className="btn" disabled={busy} onClick={() => save()}>
              Save project
            </button>
          </>
        ) : locked ? (
          <Link className="btn" href="/account">
            Switch to designer
          </Link>
        ) : (
          <>
            {!revision && (
              <button disabled={busy} onClick={() => save()}>
                {me ? 'Save' : 'Sign in & save'}
              </button>
            )}
            <button
              className="btn"
              disabled={busy}
              onClick={() => {
                if (project && JSON.stringify(look) === JSON.stringify(project.look) && !revision)
                  router.push('/orders/new?project=' + project.id)
                else save(true)
              }}
            >
              {revision ? 'Revise' : 'Request'} <ArrowRight />
            </button>
          </>
        )}
      </div>
      {revision && (
        <p className="revisionNote">Artist feedback · {revision.revisions.at(-1)?.note}</p>
      )}
      <div className="bench">
        <div className={'choices ' + (tab === 'Design' ? 'selected' : '')}>
          <h3>Design</h3>
          <label>
            Garment
            <select
              value={look.garment}
              onChange={(e) => {
                edit({
                  garment: e.target.value as Look['garment'],
                  view: look.view === 'Flat' ? 'Front' : look.view,
                })
                setMode('2D')
              }}
            >
              {garments.map((g) => (
                <option key={g}>{g}</option>
              ))}
            </select>
          </label>
          <label>
            Proportions
            <select
              value={look.body}
              onChange={(e) => edit({ body: e.target.value as Look['body'] })}
            >
              {['Classic', 'Lean', 'Full'].map((g) => (
                <option key={g}>{g}</option>
              ))}
            </select>
          </label>
          {!revision && (
            <>
              <h4>Swatches</h4>
              {works
                .filter((v) => v.listed && editable(v))
                .map((v) => (
                  <button
                    key={v.id}
                    className="mini"
                    aria-pressed={w.id === v.id}
                    onClick={() => changeWork(v)}
                  >
                    <img alt="" src={preview(v.id) + '?small'} />
                    {v.title}
                  </button>
                ))}
            </>
          )}
          {projects.length > 0 && (
            <details>
              <summary>Saved projects</summary>
              {projects.map((p) => (
                <Link className="projectLink" key={p.id} href={projectHref(p.id)}>
                  {works.find((v) => v.id === p.look.work)?.title || 'Unavailable'} ·{' '}
                  {p.look.garment}
                </Link>
              ))}
            </details>
          )}
        </div>
        <div className="model">
          <div className="modes">
            {views
              .filter((v) => look.garment === 'Scarf' || v !== 'Flat')
              .map((v) => (
                <button
                  key={v}
                  aria-pressed={mode === '2D' && v === look.view}
                  onClick={() => {
                    edit({ view: v })
                    setMode('2D')
                  }}
                >
                  {v}
                </button>
              ))}
            {look.garment === 'Scarf' && (
              <button onClick={show3d} aria-pressed={mode === '3D'}>
                <Box /> 3D
              </button>
            )}
          </div>
          {mode === '3D' ? (
            <Drape look={look} />
          ) : mode === 'Tile' ? (
            <div
              className="edge"
              style={{
                backgroundImage: 'url(' + preview(w.id) + ')',
                backgroundSize: look.scale / (look.repeat ? 5 : 3) + '%',
                backgroundPosition: look.x + 'px ' + look.y + 'px',
                filter: filterFor[look.palette],
              }}
            />
          ) : (
            <div
              className={'canvas' + (can('placement') ? ' movable' : '')}
              onPointerDown={(e) => {
                if (can('placement')) {
                  drag.current = { x: e.clientX, y: e.clientY, look }
                  e.currentTarget.setPointerCapture(e.pointerId)
                }
              }}
              onPointerMove={(e) => {
                const d = drag.current
                if (!d) return
                const clamp = (v: number) => Math.max(-100, Math.min(100, Math.round(v)))
                const factor = 540 / e.currentTarget.clientHeight
                setMoving({
                  ...d.look,
                  x: clamp(d.look.x + (e.clientX - d.x) * factor),
                  y: clamp(d.look.y + (e.clientY - d.y) * factor),
                })
              }}
              onLostPointerCapture={() => {
                if (moving) edit(moving)
                drag.current = null
                setMoving(undefined)
              }}
            >
              <Mannequin look={look} />
            </div>
          )}
          <small>
            {can('placement') && mode === '2D' && (
              <>
                <Move /> Drag print ·{' '}
              </>
            )}
            Visual estimate {mode === 'Tile' ? '· Repeat edges' : ''}
          </small>
          <Credit w={w} copy={false} />
        </div>
        <div className="tabs">
          {tabs.map((v) => (
            <button key={v} aria-pressed={tab === v} onClick={() => setTab(v)}>
              {v}
            </button>
          ))}
        </div>
        <div className="right">
          <div className={tab === 'Adjust' ? 'selected' : ''}>
            <h3>Adjust</h3>
            {range('scale', 'Scale %', 40, 220, can('scale'))}
            <label className="check">
              <input
                type="checkbox"
                disabled={!can('repeat')}
                checked={look.repeat}
                onChange={(e) => edit({ repeat: e.target.checked })}
              />
              Repeat pattern
            </label>
            <label>
              Colour{!can('recolour') && <Lock />}
              <select
                aria-label="Colour"
                value={look.palette}
                disabled={!can('recolour')}
                onChange={(e) => edit({ palette: e.target.value as Look['palette'] })}
              >
                {palettes.map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            </label>
            <details>
              <summary>Advanced</summary>
              {range('x', 'Move X', -100, 100, can('placement'))}
              {range('y', 'Move Y', -100, 100, can('placement'))}
              {range('angle', 'Angle', -180, 180, can('rotate'))}
              <button
                className="underline"
                onClick={() => setMode(mode === 'Tile' ? '2D' : 'Tile')}
              >
                {mode === 'Tile' ? 'Return to garment' : 'Inspect repeat edges'}
              </button>
            </details>
          </div>
          <div className={tab === 'Terms' ? 'selected' : ''}>
            <Terms w={w} scope={look.scope} />
            <Link href={'/work/' + w.id} className="underline">
              {pagesBase ? 'Compare licences' : 'Compare licences or ask the artist'}
            </Link>
            {pagesBase ? (
              <small>Projects stay in this browser. No licence is issued.</small>
            ) : (
              !me && <small>Save or request to continue as the local demo designer.</small>
            )}
            {!pagesBase && project && can('share') && (
              <>
                <button
                  onClick={() => send({ action: 'share', id: project.id, enable: !project.shared })}
                >
                  {project.shared ? 'Revoke link' : 'Share saved preview'}
                </button>
                {project.shared && (
                  <Copy
                    label="Copy link"
                    value={
                      typeof window === 'undefined'
                        ? ''
                        : location.origin + '/shared/' + project.shared
                    }
                  />
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
