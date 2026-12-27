'use client'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { useRouter } from 'next/navigation'
import {
  workHref,
  pagesBase,
  defaultDetail,
  emptyRegion,
  description,
  preview,
  rights,
  rightKeys,
  type Work,
  type Region,
  type Audience,
  type Terms,
} from '@/lib/model'
import { useApp, post, SignIn, Terms as ShowTerms } from './common'
import { Guidance } from './Accounts'

type Info = Pick<
  Work,
  | 'title'
  | 'credit'
  | 'collection'
  | 'origin'
  | 'colour'
  | 'technique'
  | 'story'
  | 'motif'
  | 'detail'
  | 'personal'
  | 'commercial'
>
type Draft = { info: Info; edits: Region; asset?: string; stage: number }
const fields = {
  title: 'Title',
  origin: 'Country of origin',
  technique: 'Technique',
  colour: 'Colour',
  motif: 'Motif or local name',
  collection: 'Collection',
  credit: 'Preferred attribution',
  story: 'Story',
}
const blank: Terms = { price: 0, allow: [], conditions: '' }
export function Upload() {
  const { me, works } = useApp()
  const version = useSearchParams().get('edit')
  if (me?.role !== 'artist') return <SignIn artist />
  const w = works.find((v) => v.id === version && v.maker.id === me.id)
  return (
    <Wizard key={version} old={w} storage={pagesBase + 'draft:' + me.id + ':' + (w?.id || 'new')} />
  )
}
function Wizard({ old, storage }: { old?: Work; storage: string }) {
  const { me, pricing } = useApp()
  const router = useRouter()
  const [draft, set] = useState<Draft>({
    info: old || {
      title: '',
      origin: '',
      colour: '',
      technique: '',
      credit: '',
      story: '',
      motif: '',
      collection: '',
      commercial: blank,
      personal: blank,
    },
    edits: emptyRegion,
    stage: old ? 1 : 0,
  })
  const { info, edits, stage, asset } = draft
  const [file, choose] = useState<File>()
  const [local, setLocal] = useState('')
  const [progress, setProgress] = useState<number>()
  const [error, report] = useState('')
  const [busy, wait] = useState(false)
  const [scope, setScope] = useState<Audience>('commercial')
  useEffect(() => {
    const saved = sessionStorage.getItem(storage)
    if (saved) queueMicrotask(() => set(JSON.parse(saved)))
  }, [storage])
  useEffect(() => {
    if (!file) return
    const u = URL.createObjectURL(file)
    queueMicrotask(() => setLocal(u))
    return () => URL.revokeObjectURL(u)
  }, [file])
  function update(patch: Partial<Draft>) {
    const next = { ...draft, ...patch }
    set(next)
    report('')
    sessionStorage.setItem(storage, JSON.stringify(next))
  }
  function adjust(patch: Partial<Region>) {
    update({ edits: { ...edits, ...patch }, asset: undefined })
  }
  const detail = info.detail || defaultDetail
  function updateDetail(patch: Partial<typeof detail>) {
    update({ info: { ...info, detail: { ...detail, ...patch } } })
  }
  function terms(s: Audience, patch: Partial<Terms>) {
    update({ info: { ...info, [s]: { ...info[s], ...patch } } })
  }
  async function upload() {
    if (!file) return
    if (pagesBase) {
      wait(true)
      try {
        const { browserPreview } = await import('@/lib/browserPreview')
        const data = await browserPreview(file, edits)
        const { id } = await post({ action: 'localPreview', data, edits })
        update({ asset: id })
      } catch (error) {
        report(error instanceof Error ? error.message : 'Could not create this preview.')
      } finally {
        wait(false)
      }
      return
    }
    const form = new FormData()
    form.set('file', file)
    form.set('edits', JSON.stringify(edits))
    const xhr = new XMLHttpRequest()
    xhr.open('POST', '/api')
    xhr.setRequestHeader('X-Seasign', '1')
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) setProgress(e.loaded / e.total)
    }
    xhr.responseType = 'json'
    xhr.onload = () => {
      if (xhr.response?.id) update({ asset: xhr.response.id })
      else report(xhr.response?.error || 'Could not upload. Retry below.')
    }
    xhr.onerror = () => report('Connection lost. Your edits are still here. Retry below.')
    xhr.onloadend = () => {
      setProgress(undefined)
      wait(false)
    }
    wait(true)
    setProgress(0)
    xhr.send(form)
  }
  async function submit() {
    if (stage === 0 && !asset && !old) {
      report('Create a preview first.')
      return
    }
    if (
      stage === 1 &&
      detail.guidance &&
      (!detail.reviewed ||
        !detail.source.trim() ||
        detail.reviewed > new Date().toISOString().slice(0, 10))
    ) {
      report('Enter the source and review date for public guidance.')
      return
    }
    if (stage === 2 && !description.safeParse(info).success) {
      report('Check your details and price each offered licence.')
      return
    }
    if (stage < 3) {
      update({ stage: stage + 1 })
      window.scrollTo(0, 0)
      return
    }
    wait(true)
    try {
      const result = await post({ action: 'publish', id: old?.id, asset, info, confirmed: true })
      sessionStorage.removeItem(storage)
      router.push(workHref(result.id))
      if (!pagesBase) router.refresh()
    } catch (e) {
      report(e instanceof Error ? e.message : 'Please retry.')
      wait(false)
    }
  }
  const src = asset || old?.id
  return (
    <div className="page narrow">
      <p className="eyebrow">Artist workspace · Step {stage + 1} of 4</p>
      <h1>{['Photo or scan', 'Tell its story', 'Set permissions', 'Buyer preview'][stage]}</h1>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <fieldset disabled={busy}>
          {stage === 0 && (
            <>
              <Guidance upload />
              {pagesBase && (
                <p>
                  Use a test image. Your file stays on this device. This demo saves a watermarked
                  preview in your browser and displays it only here.
                </p>
              )}
              <label>
                JPEG, PNG or WebP · Up to 12 MB
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => {
                    choose(e.target.files?.[0])
                    update({ asset: undefined })
                  }}
                />
              </label>
              {file && (
                <>
                  <div className="pair">
                    {(['crop', 'angle'] as const).map((k) => (
                      <label key={k}>
                        {k === 'crop' ? 'Crop each edge %' : 'Straighten °'} · {edits[k]}
                        <input
                          type="range"
                          min={k === 'crop' ? 0 : -45}
                          max={k === 'crop' ? 30 : 45}
                          value={edits[k]}
                          onChange={(e) => adjust({ [k]: +e.target.value })}
                        />
                      </label>
                    ))}
                  </div>
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={edits.cleanup}
                      onChange={(e) => adjust({ cleanup: e.target.checked })}
                    />
                    Clean near-white background
                  </label>
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={edits.layer}
                      onChange={(e) => adjust({ layer: e.target.checked })}
                    />
                    Add editable colour selection
                  </label>
                  {edits.layer && (
                    <div className="row">
                      <label>
                        Source colour
                        <input
                          type="color"
                          value={edits.target}
                          onChange={(e) => adjust({ target: e.target.value })}
                        />
                      </label>
                      <label>
                        Replacement
                        <input
                          type="color"
                          value={edits.replace}
                          onChange={(e) => adjust({ replace: e.target.value })}
                        />
                      </label>
                      <label>
                        Tolerance
                        <input
                          type="range"
                          min="1"
                          max="150"
                          value={edits.tolerance}
                          onChange={(e) => adjust({ tolerance: +e.target.value })}
                        />
                      </label>
                    </div>
                  )}
                  <button type="button" className="btn secondary" onClick={upload}>
                    {error
                      ? 'Retry upload'
                      : pagesBase
                        ? 'Create local preview'
                        : 'Create private preview'}
                  </button>
                  {progress !== undefined && (
                    <progress aria-label="Upload progress" value={progress} />
                  )}
                </>
              )}
              <div className="pair">
                {local && (
                  <div>
                    Original
                    <img alt="Original" src={local} />
                  </div>
                )}
                {src && (
                  <div>
                    Preview
                    <img
                      key={src}
                      alt={pagesBase ? 'Local preview' : 'Private preview'}
                      src={preview(src)}
                    />
                  </div>
                )}
              </div>
              <small>
                Keep sensitive or unreviewed cultural material private. Watermarks discourage
                copying but cannot prevent screenshots.
              </small>
            </>
          )}
          {stage === 1 &&
            Object.entries(fields).map(([key, label]) => (
              <label key={key}>
                {label}
                {key === 'story' ? (
                  <textarea
                    required
                    maxLength={1500}
                    value={info.story}
                    onChange={(e) => update({ info: { ...info, story: e.target.value } })}
                  />
                ) : (
                  <input
                    required
                    maxLength={120}
                    value={info[key as keyof typeof fields]}
                    onChange={(e) => update({ info: { ...info, [key]: e.target.value } })}
                  />
                )}
              </label>
            ))}
          {stage === 1 && src && (
            <details>
              <summary>Mark a motif & add public context</summary>
              <p>Tap a detail or adjust the marker. Leave private or unreviewed guidance blank.</p>
              <button
                type="button"
                className="motifPicker"
                aria-label="Position motif marker"
                onClick={(e) => {
                  if (e.detail === 0) return
                  const rect = e.currentTarget.getBoundingClientRect()
                  updateDetail({
                    x: Math.round((100 * (e.clientX - rect.left)) / rect.width),
                    y: Math.round((100 * (e.clientY - rect.top)) / rect.height),
                  })
                }}
              >
                <img alt="" src={preview(src)} />
                <span style={{ left: detail.x + '%', top: detail.y + '%' }} />
              </button>
              <div className="pair">
                {(['x', 'y'] as const).map((k) => (
                  <label key={k}>
                    Marker {k.toUpperCase()} · {detail[k]}%
                    <input
                      type="range"
                      value={detail[k]}
                      min="0"
                      max="100"
                      onChange={(e) => updateDetail({ [k]: +e.target.value })}
                    />
                  </label>
                ))}
              </div>
              <label>
                Local name
                <input
                  maxLength={120}
                  value={detail.local}
                  onChange={(e) => updateDetail({ local: e.target.value })}
                />
              </label>
              <label>
                Context or regional variation
                <textarea
                  maxLength={600}
                  value={detail.context}
                  onChange={(e) => updateDetail({ context: e.target.value })}
                />
              </label>
              <label>
                Public source
                <input
                  maxLength={300}
                  value={detail.source}
                  onChange={(e) => updateDetail({ source: e.target.value })}
                />
              </label>
              <label>
                Practitioner guidance cleared for public use
                <textarea
                  maxLength={600}
                  value={detail.guidance}
                  onChange={(e) => updateDetail({ guidance: e.target.value })}
                />
              </label>
              <label>
                Review date
                <input
                  type="date"
                  value={detail.reviewed}
                  onChange={(e) => updateDetail({ reviewed: e.target.value })}
                />
              </label>
            </details>
          )}
          {stage === 2 && (
            <>
              <p>
                Unchecked uses stay off. Only allow production together with commercial previews. AI
                and export choices record consent only. No AI or export service runs here.
              </p>
              {(['personal', 'commercial'] as const).map((s) => (
                <div className="paper" key={s}>
                  <h3>{s === 'personal' ? 'Personal' : 'Commercial'}</h3>
                  <label>
                    Price in {pricing.currency} · Required for previews
                    <input
                      type="number"
                      min=".01"
                      max="1000000"
                      step=".01"
                      required={info[s].allow.includes('preview')}
                      value={info[s].price / 100 || ''}
                      onChange={(e) => terms(s, { price: Math.round(+e.target.value * 100) })}
                    />
                  </label>
                  <label>
                    Conditions
                    <textarea
                      value={info[s].conditions}
                      maxLength={800}
                      onChange={(e) => terms(s, { conditions: e.target.value })}
                    />
                  </label>
                  <div className="pair">
                    {rightKeys
                      .filter((k) => !pagesBase || !['share', 'export', 'download'].includes(k))
                      .filter((k) => s === 'commercial' || k !== 'commercial')
                      .map((k) => (
                        <label key={k} className="check">
                          <input
                            type="checkbox"
                            aria-label={s + ' ' + rights[k]}
                            checked={info[s].allow.includes(k)}
                            onChange={(e) =>
                              terms(s, {
                                allow: e.target.checked
                                  ? [...info[s].allow, k]
                                  : info[s].allow.filter((v) => v !== k),
                              })
                            }
                          />
                          {rights[k]}
                        </label>
                      ))}
                  </div>
                </div>
              ))}
            </>
          )}
          {stage === 3 && src && me && (
            <>
              <img className="review" src={preview(src)} alt={info.title} />
              <h3>{info.title}</h3>
              <p>
                {info.credit} · {info.origin} · {info.technique}
              </p>
              <p>{info.story}</p>
              <ShowTerms
                w={{
                  ...info,
                  id: src,
                  maker: me,
                  series: src,
                  version: 1,
                  currency: pricing.currency,
                  listed: false,
                  study: false,
                }}
                scope={scope}
                onScope={setScope}
              />
              <label className="check">
                <input type="checkbox" required />
                {pagesBase
                  ? 'I have permission to use this image in the local demo.'
                  : 'I hold the rights and approve public display of this preview and profile. There are no unresolved cultural restrictions.'}
              </label>
            </>
          )}
          {error && <p role="alert">{error}</p>}
          <div className="between">
            {stage > 0 && (
              <button type="button" onClick={() => update({ stage: stage - 1 })}>
                Back
              </button>
            )}
            <button className="btn" disabled={stage === 0 && (!src || (!!file && !asset))}>
              {stage === 3
                ? pagesBase
                  ? 'Publish on this device'
                  : 'Publish artwork'
                : 'Continue'}
            </button>
          </div>
          <small>
            Draft saved in this tab. After reload, reselect your original to adjust it again.
          </small>
        </fieldset>
      </form>
    </div>
  )
}
