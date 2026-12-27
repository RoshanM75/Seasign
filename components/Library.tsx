'use client'
import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { useState } from 'react'
import { useApp, Empty } from './common'
import { preview } from '@/lib/model'

const entries = [
  [
    'batik-blok',
    'Malaysian block batik',
    'Malaysia',
    'Batik blok',
    'A block carries hot wax to the surface of the cloth. The wax resists dye, so each impression leaves part of the ground untouched. Look at the small intervals between impressions to see how the maker builds a repeat.',
    'In Malaysian workshops, carved or metal blocks are one route into the wider history of wax-resist textiles. Hand drawing is another.',
    'Kraftangan Malaysia · Batik Blok',
    'https://kraftangan.gov.my/en/services/download/pdf/jenis-tekstil/152-malaysian-batik/file#page=1',
  ],
  [
    'batik-tulis',
    'Indonesian batik tulis',
    'Indonesia',
    'Canting',
    'A small spouted tool called a canting lets the maker draw with liquid wax. Lines of resist keep selected areas free of dye. Further rounds of waxing and dyeing can build up the colour.',
    'The hand-drawn process has many local histories across Indonesia. The linked museum example is one account, not a guide to all regions.',
    'Australian Museum · The Batik Process',
    'https://australian.museum/learn/cultures/international-collection/balinese/the-batik-process/',
  ],
  [
    'songket-malaysia',
    'Malaysian songket',
    'Malaysia',
    'Songket',
    'The weaver introduces extra threads across the base cloth. Metallic yarn can catch the light above the ground. Look for changes in sheen at the edge of each woven figure.',
    'Long associated with court dress, songket is also worn for celebrations. Materials and use vary across weaving communities.',
    'UNESCO · Songket',
    'https://www.unesco.org/archives/multimedia/document-5619',
  ],
  [
    'songket-indonesia',
    'Indonesian songket',
    'Indonesia',
    'Songket Palembang',
    'In this South Sumatran example, supplementary weft threads form patterns across the woven ground. Notice how a dense border can frame a more open centre.',
    'Palembang is one historical centre of songket weaving. This example cannot establish the names or meanings used elsewhere in Indonesia.',
    'Indonesia Travel · Palembang example',
    'https://www.indonesia.travel/id/id/destination/sumatra/south-sumatra/songket-zainal',
  ],
  [
    'krama',
    'Cambodian krama',
    'Cambodia',
    'ក្រមា · Krama',
    'Coloured threads running along and across the loom can intersect to form checks. Follow a single stripe through a crossing to see how two colours meet.',
    'This woven cloth has long been part of everyday Cambodian life, from a head covering to a carrier. Materials, sizes and ways of wearing it vary.',
    'UNESCO · Krama in Cambodia',
    'https://www.unesco.org/en/articles/unesco-congratulates-cambodia-kramas-inscription?hub=80094',
  ],
  [
    'tais',
    'Tais of Timor-Leste',
    'Timor-Leste',
    'Tais',
    'In some weaving traditions, selected threads are bound before dyeing. When they are aligned on the loom, the undyed sections come together into a pattern.',
    'Weaving knowledge passes between generations. Communities in Timor-Leste have distinct practices around dress, exchange and ceremony. Seek local advice before interpreting any detail.',
    'UNESCO · Tais',
    'https://www.unesco.org/archives/multimedia/document-5636',
  ],
]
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
              <Link key={w.id} href={'/work/' + w.id + '#motif'}>
                <img width="55" height="55" alt="" loading="lazy" src={preview(w.id) + '?small'} />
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
