'use client'
import { type Data } from '@/lib/model'
import { Shell, Empty, Terms } from './common'
import { Home } from './Home'
import { Explore, Artwork, Artists } from './Discovery'
import { Library } from './Library'
import { Studio } from './Studio'
import { Orders, Proof } from './Orders'
import { Account, Saved, Workspace } from './Accounts'
import { Upload } from './Upload'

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
  return <Shell data={data}>{current()}</Shell>
}
