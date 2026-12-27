'use client'
import { pagesBase, type Data } from '@/lib/model'
import { useState, useEffect } from 'react'
import { useSearchParams } from 'next/navigation'
import { Shell, Empty, Terms, ButtonLink } from './common'
import { Home } from './Home'
import { Explore, Artwork, Artists } from './Discovery'
import { Library } from './Library'
import { Studio } from './Studio'
import { Orders, Proof } from './Orders'
import { Account, Saved, Workspace } from './Accounts'
import { Upload } from './Upload'

type Props = { path: string[]; data: Data }
function Guide() {
  return (
    <section className="page narrow">
      <p className="eyebrow">SEASIGN · Interactive demo</p>
      <h1>From swatch to sample</h1>
      <p>
        This demo runs in your browser. Use fictional details and test images. Your changes stay on
        this device. All payments and orders are simulated.
      </p>
      <h3>Try a commission</h3>
      <p>
        Adjust a scarf in Studio, choose Request and describe the project. Submit the brief and
        switch to the artist on the order page. You can ask for changes or approve the request.
      </p>
      <p>
        Switch back to the designer to try checkout and order a sample. Approve the same sample in
        both roles before starting production.
      </p>
      <ButtonLink to="/studio">Try in Studio</ButtonLink>
      <h3>Try publishing</h3>
      <p>
        Choose a studio or create a demo profile. Make a watermarked preview, add a credit and set
        licence terms. Find your work in Explore.
      </p>
      <ButtonLink secondary to="/workspace/upload">
        Share my artwork
      </ButtonLink>
    </section>
  )
}

function BrowserRoute({ data, path }: Props) {
  const params = useSearchParams()
  const page = path[0]
  const id = params.get(page === 'orders' ? 'order' : page === 'artists' ? 'artist' : 'item')
  return (
    <Views data={data} path={id ? [page, id, ...(params.has('revise') ? ['revise'] : [])] : path} />
  )
}

function BrowserSite({ data, path }: Props) {
  const [local, setLocal] = useState<Data>()
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let active = true
    let unsubscribe: (() => void) | undefined
    import('@/lib/browser')
      .then(async (db) => {
        await db.init()
        if (active) unsubscribe = db.subscribe(setLocal)
      })
      .catch((error) => {
        console.error(error)
        if (active) setFailed(true)
      })
    return () => {
      active = false
      unsubscribe?.()
    }
  }, [])
  if (failed)
    return (
      <Empty title="Couldn’t load the interactive demo">
        <p>Check your connection and allow storage for this site. Reload to try again.</p>
        <button className="btn" onClick={() => location.reload()}>
          Reload
        </button>
      </Empty>
    )
  if (!local && path.length)
    return (
      <p className="page" role="status">
        Loading SEASIGN…
      </p>
    )
  if (path.length === 1 && ['work', 'artists', 'orders'].includes(path[0]))
    return <BrowserRoute data={local || data} path={path} />
  return <Views data={local || data} path={path} />
}

export function Site(props: Props) {
  return pagesBase ? <BrowserSite {...props} /> : <Views {...props} />
}
function Views({ path, data }: Props) {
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
  return (
    <Shell key={data.me?.id || 'guest'} data={data}>
      {pagesBase && page === 'guide' ? <Guide /> : current()}
    </Shell>
  )
}
