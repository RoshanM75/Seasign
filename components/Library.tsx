'use client'
import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { useState } from 'react'
import { useApp, Empty } from './common'
import { thumbnail, workHref } from '@/lib/model'

import { entries } from '@/lib/traditions'

export function LibraryList() {
  return (
    <div className="indexList">
      {entries.map(([id, title, country], i) => (
        <Link key={id} href={'/library/' + id}>
          <small>0{i + 1}</small>
          <span>{title}</span>
          <small>{country}</small>
          <ArrowUpRight />
        </Link>
      ))}
    </div>
  )
}
export function Library({ slug }: { slug?: string }) {
  const { works } = useApp()
  const [q, set] = useState('')
  const entry = entries.find((e) => e[0] === slug)
  if (slug && !entry) return <Empty />
  if (entry) {
    const [, title, country, term, process, history, source, url] = entry
    return (
      <section className="page narrow">
        <Link className="textLink" href="/library">
          ← Textile library
        </Link>
        <p className="eyebrow">{country} · Regional example</p>
        <h1>{title}</h1>
        <h3>{term}</h3>
        <p>{history}</p>
        <h3>How to look</h3>
        <p>{process}</p>
        <a className="textLink" href={url} target="_blank" rel="noreferrer">
          {source} <ArrowUpRight />
        </a>
        <aside className="paper">
          <h3>Reference only</h3>
          <p>
            Draft summary awaiting source and practitioner review. No public guidance or review date
            recorded. No image, interpretation, artist attribution or commercial use has been
            cleared for this entry.
          </p>
        </aside>
        <Link className="textLink" href="/library#dictionary">
          Browse the dictionary <ArrowUpRight />
        </Link>
      </section>
    )
  }
  const match = (s: string) => s.toLowerCase().includes(q.toLowerCase())
  return (
    <div className="page">
      <p className="eyebrow">Field notes</p>
      <h1>Textile library</h1>
      <p>Regional starting points. These draft notes convey no rights to use a design.</p>
      <LibraryList />
      <section id="dictionary">
        <h2>Motif & technique dictionary</h2>
        <label>
          Find a detail or local term
          <input
            type="search"
            value={q}
            onChange={(e) => set(e.target.value)}
            placeholder="Try canting or wave"
          />
        </label>
        {!entries.some((e) => match(e.slice(1, 4).join(' '))) &&
          !works.some(
            (w) => w.listed && match([w.motif, w.title, w.detail?.local, w.origin].join(' ')),
          ) && <p>No matching entries. Try a country or a shorter term.</p>}
        <div className="indexList">
          {entries
            .filter((e) => match(e.slice(1, 4).join(' ')))
            .map(([id, , country, term]) => (
              <Link key={id} href={'/library/' + id}>
                <span>{term}</span>
                <small>{country} · Term</small>
                <ArrowUpRight />
              </Link>
            ))}
          {works
            .filter(
              (w) => w.listed && match([w.motif, w.title, w.detail?.local, w.origin].join(' ')),
            )
            .map((w) => (
              <Link key={w.id} href={workHref(w.id) + '#motif'}>
                <img width="55" height="55" alt="" loading="lazy" src={thumbnail(w.id)} />
                <span>{w.motif}</span>
                <small>
                  {w.study ? 'Demo motif' : 'Artist label'} · {w.title}
                </small>
                <ArrowUpRight />
              </Link>
            ))}
        </div>
        <small>
          Motif names come from the individual works. No traditional symbolism is implied.
        </small>
      </section>
    </div>
  )
}
