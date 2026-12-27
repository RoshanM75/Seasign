'use client'
import { useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { ArrowUpRight, SlidersHorizontal, Search, ZoomIn, Dices, Lock } from 'lucide-react'
import {
  thumbnail,
  workHref,
  artistHref,
  pagesBase,
  defaultDetail,
  initial,
  allowed,
  preview,
  money,
  editable,
  type Work,
  type Audience,
  type Artist,
} from '@/lib/model'
import { useApp, BookmarkButton, Credit, Copy, Terms, ButtonLink, Empty, SignIn } from './common'
import { ViewSwitch, Photo } from './Home'
import { Mannequin } from './Mannequin'

export function Cards({ works, cloth = true }: { works: Work[]; cloth?: boolean }) {
  return (
    <div className="cards">
      {works.map((w) => {
        const price = w[initial(w).scope].price
        return (
          <article key={w.id} className="card">
            <Link className="tile" href={workHref(w.id)} aria-label={w.title}>
              {cloth || !editable(w) ? (
                <img src={thumbnail(w.id)} alt={w.title} loading="lazy" />
              ) : w.study && w.series !== 'check' ? (
                <Photo work={w} />
              ) : (
                <Mannequin look={initial(w)} />
              )}
              {!editable(w) && (
                <small>
                  <Lock /> View only
                </small>
              )}
            </Link>
            <BookmarkButton w={w} />
            <div className="between">
              <Credit w={w} copy={false} />
              {editable(w) && <small>{money(price, w.currency)}</small>}
            </div>
            <small>
              {w.study ? 'Demo study' : 'Artist upload'} ·{' '}
              {editable(w) ? initial(w).scope + ' licence' : 'No licence'}
            </small>
          </article>
        )
      })}
    </div>
  )
}
function values(w: Work) {
  return {
    Country: [w.origin],
    'Art form': [w.technique],
    Colour: [w.colour],
    Motif: [w.motif],
    Artist: [w.maker.name],
    Use: editable(w)
      ? [
          ...(['commercial', 'personal'] as const).filter((s) => allowed(w, s, 'preview')),
          ...w.personal.allow,
          ...w.commercial.allow,
        ]
      : ['View only'],
  }
}
function pickTextile(works: Work[]) {
  return works[Math.floor(Math.random() * works.length)]
}
export function Explore() {
  const { works } = useApp()
  const all = works.filter((w) => w.listed)
  const params = useSearchParams()
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const query = params.get('q') || ''
  const cloth = params.get('view') !== 'worn'
  function change(key: string, value: string) {
    const p = new URLSearchParams(window.location.search)
    if (value) p.set(key, value)
    else p.delete(key)
    window.history.replaceState(null, '', window.location.pathname + '?' + p)
  }
  const keys: (keyof ReturnType<typeof values>)[] = [
    'Country',
    'Art form',
    'Colour',
    'Motif',
    'Artist',
    'Use',
  ]
  const found = all.filter((w) => {
    const v = values(w)
    return (
      [w.title, w.story, w.collection, ...Object.values(v).flat()]
        .join(' ')
        .toLowerCase()
        .includes(query.trim().toLowerCase()) &&
      keys.every((k) => !params.get(k) || v[k].includes(params.get(k)!))
    )
  })
  function surprise() {
    const pick = pickTextile(found)
    if (pick) router.push(workHref(pick.id))
  }
  const active = [...keys, 'q'].filter((k) => params.get(k))
  return (
    <div className="page">
      <p className="eyebrow">The collection · Demo & artist studies</p>
      <div className="between">
        <h1>Explore textiles</h1>
        <button className="pull" disabled={!found.length} onClick={surprise}>
          <Dices /> Surprise me
        </button>
      </div>
      <div className="tools">
        <label className="search">
          <Search />
          <input
            type="search"
            placeholder="Search textiles, makers, motifs…"
            aria-label="Search textiles"
            value={query}
            onChange={(e) => change('q', e.target.value)}
          />
        </label>
        <button className="toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
          <SlidersHorizontal /> Filters {active.length || ''}
        </button>
        <ViewSwitch cloth={cloth} set={(v) => change('view', v ? '' : 'worn')} />
      </div>
      <div className={'filters' + (open ? ' open' : '')}>
        {keys.map((k) => (
          <label key={k}>
            {k}
            <select value={params.get(k) || ''} onChange={(e) => change(k, e.target.value)}>
              <option value="">All</option>
              {[...new Set(all.flatMap((w) => values(w)[k]))].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <div className="row results" aria-live="polite">
        <strong>
          {found.length} {found.length === 1 ? 'textile' : 'textiles'}
        </strong>
        {active.map((k) => (
          <button key={k} onClick={() => change(k, '')}>
            {params.get(k)} ×
          </button>
        ))}
        {active.length > 0 && (
          <button
            className="underline"
            onClick={() =>
              window.history.replaceState(
                null,
                '',
                window.location.pathname + (cloth ? '' : '?view=worn'),
              )
            }
          >
            Clear all
          </button>
        )}
      </div>
      {found.length ? (
        <Cards works={found} cloth={cloth} />
      ) : (
        <p>No results. Remove a filter or try another motif.</p>
      )}
    </div>
  )
}
function Inquiry({ artist, w }: { artist: Artist; w?: Work }) {
  const { me, send, pending } = useApp()
  return (
    <details className="ask">
      <summary>Ask the artist</summary>
      {me?.role === 'designer' ? (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            send(
              {
                action: 'message',
                artist: artist.id,
                work: w?.id,
                kind: 'Custom work',
                message: new FormData(e.currentTarget).get('message'),
              },
              '/account',
            )
          }}
        >
          <label>
            Custom work or permission request
            <textarea name="message" required maxLength={1500} />
          </label>
          <button className="btn" disabled={pending}>
            {pagesBase ? 'Send test request' : 'Send request'}
          </button>
        </form>
      ) : (
        <SignIn />
      )}
    </details>
  )
}
export function Artwork({ w }: { w: Work }) {
  const { works } = useApp()
  const [scope, setScope] = useState<Audience>(initial(w).scope)
  const [zoom, setZoom] = useState(false)
  const [pos, setPos] = useState('50% 50%')
  const [cloth, setCloth] = useState(true)
  const can = allowed(w, scope, 'preview')
  const d = w.detail || defaultDetail
  const point = d.x + '% ' + d.y + '%'
  return (
    <div className="page">
      <div className="detail">
        <div>
          <div className="art">
            {cloth || !can ? (
              <button
                className={'zoom' + (zoom ? ' zoomed' : '')}
                aria-pressed={zoom}
                aria-label="Zoom textile"
                onClick={() => setZoom(!zoom)}
                onPointerMove={(e) => {
                  const b = e.currentTarget.getBoundingClientRect()
                  setPos(
                    (100 * (e.clientX - b.left)) / b.width +
                      '% ' +
                      (100 * (e.clientY - b.top)) / b.height +
                      '%',
                  )
                }}
              >
                <img style={{ transformOrigin: pos }} alt={w.title} src={preview(w.id)} />
                <ZoomIn />
              </button>
            ) : w.study && w.series !== 'check' ? (
              <Photo work={w} lazy={false} />
            ) : (
              <Mannequin look={initial(w, scope)} />
            )}
            {(cloth || !can) && !zoom && (
              <a
                href="#motif"
                className="motifPoint"
                aria-label={'Inspect motif: ' + w.motif}
                style={{ left: d.x + '%', top: d.y + '%' }}
              >
                +
              </a>
            )}
            <BookmarkButton w={w} />
            {can && <ViewSwitch cloth={cloth} set={setCloth} />}
          </div>
          <small>
            Watermarked preview · {w.study ? 'Illustrative demo' : 'Artist upload'} · Version{' '}
            {w.version}
          </small>
        </div>
        <div>
          <p className="eyebrow">
            {w.origin} / {w.technique}
          </p>
          <h1>{w.title}</h1>
          <div className="row">
            <Link className="textLink" href={artistHref(w.maker.id)}>
              {w.maker.name} <ArrowUpRight />
            </Link>
            <Copy value={w.credit} />
          </div>
          <p>{w.story}</p>
          <Terms w={w} scope={scope} onScope={setScope} />
          {can && w.listed ? (
            <ButtonLink to={'/studio?work=' + w.id + '&scope=' + scope}>Try in Studio</ButtonLink>
          ) : (
            <strong>View only</strong>
          )}
          <Inquiry artist={w.maker} w={w} />
        </div>
      </div>
      <section className="paper motif" id="motif">
        <div>
          <img
            alt={w.motif + ' close-up'}
            width="160"
            height="160"
            src={thumbnail(w.id)}
            style={{ objectFit: 'cover', objectPosition: point, transformOrigin: point }}
          />
        </div>
        <div>
          <h3>
            {w.motif} · {d.local || w.collection}
          </h3>
          <p>{d.context || w.story}</p>
          <small>
            Source: {d.source || w.maker.name} · {w.origin} ·{' '}
            {w.study ? 'Descriptive demo label' : 'Artist-supplied term'}
          </small>
          <p>
            {d.guidance
              ? 'Artist-reported guidance (' + d.reviewed + '): ' + d.guidance
              : 'No practitioner-reviewed interpretation or ceremonial guidance recorded.'}
          </p>
          <Link className="underline" href="/library#dictionary">
            Motif dictionary
          </Link>
        </div>
      </section>
      <h2>More textiles</h2>
      <Cards works={works.filter((v) => v.listed && v.id !== w.id).slice(0, 3)} />
    </div>
  )
}
export function Artists({ slug }: { slug?: string }) {
  const { artists, works } = useApp()
  const a = artists.find((a) => a.id === slug)
  if (slug && !a) return <Empty />
  const by = (id: string) => works.filter((w) => w.listed && w.maker.id === id)
  if (a) {
    const portfolio = by(a.id)
    const study = portfolio.find((w) => w.study)
    return (
      <div className="page">
        <section className="detail">
          {study && <Photo work={study} process />}
          <div>
            <p className="eyebrow">
              {a.location} · {a.demo ? 'Fictional account' : 'Artist'}
            </p>
            <h1>{a.name}</h1>
            <p>{a.bio}</p>
            <p>{[...new Set(portfolio.map((w) => w.technique))].join(' / ')}</p>
            {portfolio.map((w) => (
              <div className="row" key={w.id}>
                {w.credit}
                <Copy value={w.credit} />
              </div>
            ))}
            <Inquiry artist={a} />
          </div>
        </section>
        {[...new Set(portfolio.map((w) => w.collection))].map((c) => (
          <div key={c}>
            <h2>{c}</h2>
            <Cards works={portfolio.filter((w) => w.collection === c)} />
          </div>
        ))}
      </div>
    )
  }
  return (
    <section className="page">
      <p className="eyebrow">Meet the makers</p>
      <h1>Artists</h1>
      <div className="cards">
        {artists
          .filter((a) => !pagesBase || by(a.id).length)
          .map((a) => {
            const work = by(a.id)[0]
            return (
              <Link key={a.id} href={artistHref(a.id)}>
                {work?.study ? (
                  <Photo work={work} process />
                ) : (
                  work && <img src={preview(work.id)} alt={work.title} />
                )}
                <h3>
                  {a.name} <ArrowUpRight />
                </h3>
                <p>
                  {a.location} · {a.demo ? 'Fictional account' : 'Artist'}
                </p>
              </Link>
            )
          })}
      </div>
    </section>
  )
}
