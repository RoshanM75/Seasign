'use client'
import Link from 'next/link'
import { useRef, useState } from 'react'
import { ArrowRight, ArrowUpRight, ChevronLeft, ChevronRight, Shirt, Layers2 } from 'lucide-react'
import { ButtonLink, Credit, Stitch, useApp, Empty } from './common'
import { thumbnail, artistHref, pagesBase, preview, type Work } from '@/lib/model'
import { LibraryList } from './Library'

export function ViewSwitch({ cloth, set }: { cloth: boolean; set: (cloth: boolean) => void }) {
  return (
    <div className="switch" aria-label="Preview mode">
      <button aria-pressed={!cloth} onClick={() => set(false)}>
        <Shirt />
        Worn
      </button>
      <button aria-pressed={cloth} onClick={() => set(true)}>
        <Layers2 />
        Cloth
      </button>
    </div>
  )
}
export function Photo({
  work,
  process = false,
  lazy = true,
}: {
  work: Work
  process?: boolean
  lazy?: boolean
}) {
  const type = process ? 'process' : 'look'
  const src = pagesBase ? preview(work.series + '-' + type) : preview(work.id) + '?type=' + type
  const small = pagesBase ? preview(work.series + '-small') : src + '&small'
  return (
    <img
      className={process ? 'process' : 'look'}
      width={process ? 623 : 1536}
      height={process ? 623 : 1024}
      loading={lazy ? 'lazy' : 'eager'}
      fetchPriority={lazy ? 'auto' : 'high'}
      src={src}
      srcSet={process ? undefined : small + ' 680w, ' + src + ' 1536w'}
      sizes={lazy ? '(max-width: 700px) 100vw, 40vw' : '(max-width: 960px) 960px, 76vw'}
      alt={
        process
          ? 'Illustrative process for ' + work.title
          : 'Illustrative model wearing ' + work.title + ' as a scarf'
      }
    />
  )
}
function Seam({ work }: { work: Work }) {
  const area = useRef<HTMLDivElement>(null)
  const [reveal, setReveal] = useState(13)
  const [drag, setDrag] = useState(false)
  const move = (clientX: number) => {
    const rect = area.current!.getBoundingClientRect()
    setReveal(Math.round(Math.max(5, Math.min(95, ((rect.right - clientX) * 100) / rect.width))))
  }
  return (
    <div className={'stage' + (drag ? ' dragging' : '')} ref={area}>
      <Photo work={work} lazy={false} />
      <div className="cloth" style={{ clipPath: 'inset(0 0 0 ' + (100 - reveal) + '%)' }}>
        <img alt={work.title + ' cloth detail'} src={preview(work.id)} />
      </div>
      <div
        className="seam"
        role="slider"
        aria-label="Reveal cloth"
        tabIndex={0}
        aria-valuemin={5}
        aria-valuemax={95}
        aria-valuenow={100 - reveal}
        aria-valuetext={reveal + '% cloth'}
        style={{ left: 100 - reveal + '%' }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          setDrag(true)
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) move(e.clientX)
        }}
        onLostPointerCapture={() => setDrag(false)}
        onKeyDown={(e) => {
          const value: Record<string, number> = {
            ArrowLeft: reveal + 5,
            ArrowDown: reveal + 5,
            ArrowRight: reveal - 5,
            ArrowUp: reveal - 5,
            Home: 95,
            End: 5,
          }
          if (e.key in value) {
            e.preventDefault()
            setReveal(Math.max(5, Math.min(95, value[e.key])))
          }
        }}
      >
        <span>
          <ChevronLeft />
          <ChevronRight />
        </span>
      </div>
      <ViewSwitch cloth={reveal >= 50} set={(v) => setReveal(v ? 95 : 13)} />
    </div>
  )
}
export function Home() {
  const { works, demo } = useApp()
  const [index, set] = useState(0)
  const featured = ['tide', 'ember', 'grove']
    .map((id) =>
      works.find(
        (w) => w.series === id && w.listed && w.study && w.commercial.allow.includes('preview'),
      ),
    )
    .filter((w): w is Work => !!w)
  const w = featured[index] || featured[0]
  if (!w)
    return (
      <Empty title="Southeast Asian textile art">
        <ButtonLink to={demo ? '/explore' : '/library'}>
          {demo ? 'Explore textiles' : 'Textile library'}
        </ButtonLink>
      </Empty>
    )
  return (
    <>
      <section aria-label="Featured textiles">
        <div className="cover">
          <div className="intro">
            <h1>
              Start with
              <br />a <em>swatch</em>
              <i>.</i>
            </h1>
            <p>
              Discover Southeast Asian textile art and license it directly from the people who make
              it.
            </p>
            <div className="row">
              <ButtonLink to="/explore">Explore textiles</ButtonLink>
              <ButtonLink secondary to="/workspace/upload">
                Share my artwork
              </ButtonLink>
            </div>
            {pagesBase && (
              <Link className="textLink" href="/guide">
                Try a demo order <ArrowUpRight />
              </Link>
            )}
          </div>
          <Seam work={w} />
        </div>
        <div className="legend">
          <div className="tag" aria-live="polite">
            <Stitch />
            <Credit w={w} />
          </div>
          <div className="picks">
            <span className="kicker">Demo swatches</span>
            {featured.map((v, i) => (
              <button
                key={v.id}
                title={v.title}
                aria-label={'Feature ' + v.title}
                aria-pressed={v.id === w.id}
                onClick={() => set(i)}
              >
                <img alt="" src={thumbnail(v.id)} />
              </button>
            ))}
          </div>
        </div>
      </section>
      <section className="story spread">
        <div className="storyPhotos">
          <Photo work={w} process />
          <Photo work={w} />
        </div>
        <div>
          <p className="eyebrow">In the studio · {w.origin}</p>
          <h2>{w.title}</h2>
          <p>{w.story}</p>
          <Link className="textLink" href={artistHref(w.maker.id)}>
            Visit {w.maker.name} <ArrowUpRight />
          </Link>
          <small>Fictional studio · Original demo study and illustrative imagery</small>
        </div>
      </section>
      <section className="spread traditions">
        <p className="eyebrow">Textile library</p>
        <h2>Six traditions to explore</h2>
        <LibraryList />
      </section>
      <section className="endnote spread">
        <div>
          <Stitch />
          <h2>From swatch to sample.</h2>
        </div>
        <div>
          <p>
            Try the edits the maker allows, then send your design for review. Each licence shows the
            fee and the artist’s share. Production waits until both of you approve the same sample.
          </p>
          <Link href="/explore" className="textLink">
            Choose a textile <ArrowRight />
          </Link>
        </div>
      </section>
    </>
  )
}
