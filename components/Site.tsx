'use client'
import { pagesBase, type Data } from '@/lib/model'
import { useLocalProjects } from './localProjects'
import { Shell, Empty, Terms, ButtonLink } from './common'
import { Home } from './Home'
import { Explore, Artwork, Artists } from './Discovery'
import { Library } from './Library'
import { Studio } from './Studio'
import { Orders, Proof } from './Orders'
import { Account, Saved, Workspace } from './Accounts'
import { Upload } from './Upload'

function Exhibition({ data, children }: { data: Data; children: React.ReactNode }) {
  const projects = useLocalProjects(data.works)
  return <Shell data={{ ...data, projects }}>{children}</Shell>
}

function Guide() {
  return (
    <section className="page narrow">
      <p className="eyebrow">SEASIGN · Interactive preview</p>
      <h1>From artist to designer</h1>
      <p>
        Explore four original studies by fictional studios. Save swatches and try the permitted
        edits in Studio. Your projects stay in this browser.
      </p>
      <h3>For artists</h3>
      <p>
        In the full app you can upload a scan privately, add its story and preferred credit, then
        set the price and allowed uses before publishing a watermarked preview.
      </p>
      <h3>For designers</h3>
      <p>
        Send an exact look to the maker for review. A licence covers the agreed design, territory
        and quantity. Production requires both parties to approve the same sample.
      </p>
      <aside className="paper">
        <strong>Try the complete commission locally</strong>
        <p>
          This static edition has no accounts, uploads or checkout. The full app includes a test
          order for 24 scarves with simulated payments and payouts.
        </p>
        <a className="textLink" href="https://github.com/RoshanM75/Seasign#run-locally">
          Setup and walkthrough ↗
        </a>
      </aside>
      <ButtonLink to="/studio">Try in Studio</ButtonLink>
    </section>
  )
}

export function Site({ path, data }: { path: string[]; data: Data }) {
  const [page, id, step] = path
  function current() {
    switch (page) {
      case undefined:
        return <Home />
      case 'explore':
        return <Explore />
      case 'artists':
        return <Artists slug={id} />
      case 'library':
        return <Library slug={id} />
      case 'studio':
        return <Studio id={id} />
      case 'account':
        return <Account />
      case 'saved':
        return <Saved />
      case 'workspace':
        return id === 'upload' ? <Upload /> : <Workspace />
      case 'orders':
        return <Orders id={id} revise={step === 'revise'} />
      case 'work': {
        const w = data.works.find((w) => w.id === id)
        if (w) return <Artwork w={w} />
        break
      }
      case 'shared': {
        const w = data.works.find((w) => w.id === data.share?.work)
        if (data.share && w)
          return (
            <div className="page narrow">
              <h1>Shared preview</h1>
              <Proof w={w} l={data.share} />
              <Terms w={w} scope={data.share.scope} />
            </div>
          )
      }
    }
    return <Empty />
  }
  if (pagesBase)
    return <Exhibition data={data}>{page === 'guide' ? <Guide /> : current()}</Exhibition>
  return <Shell data={data}>{current()}</Shell>
}
