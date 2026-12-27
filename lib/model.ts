import { z } from 'zod'

export const rights = {
  preview: 'Garment preview',
  placement: 'Move',
  scale: 'Resize',
  rotate: 'Rotate',
  repeat: 'Repeat',
  recolour: 'Recolour',
  share: 'Share preview',
  export: 'Export layout',
  download: 'Download print file',
  commercial: 'Commercial production',
  digitiseAI: 'AI digitisation',
  searchAI: 'AI visual search',
  suggestAI: 'AI palette suggestions',
  generateAI: 'AI repeats',
  training: 'AI training',
}
export const rightKeys = Object.keys(rights) as (keyof typeof rights)[]
export const audience = z.enum(['commercial', 'personal'])
export type Audience = z.infer<typeof audience>
const amount = z.int().min(0).max(100000000)
export const terms = z
  .object({ price: amount, allow: z.array(z.enum(rightKeys)), conditions: z.string().max(800) })
  .refine((t) => !t.allow.includes('preview') || t.price > 0)
export type Terms = z.infer<typeof terms>
export const text = z.string().trim().min(1).max(120)
export const notes = z.string().trim().min(1).max(1500)
export const description = z.object({
  title: text,
  origin: text,
  technique: text,
  credit: text,
  collection: text,
  story: notes,
  motif: text,
  colour: text,
  personal: terms,
  commercial: terms,
  detail: z
    .object({
      x: z.int().min(0).max(100),
      y: z.int().min(0).max(100),
      local: z.string().max(120),
      context: z.string().max(600),
      source: z.string().max(300),
      guidance: z.string().max(600),
      reviewed: z.union([z.literal(''), z.iso.date()]),
    })
    .optional(),
})
export const defaultDetail = {
  x: 50,
  y: 50,
  local: '',
  context: '',
  source: '',
  guidance: '',
  reviewed: '',
}
export type Artist = { id: string; name: string; location: string; bio: string; demo: boolean }
export type User = Artist & { role: 'artist' | 'designer' }
export type Work = z.infer<typeof description> & {
  id: string
  series: string
  version: number
  maker: Artist
  currency: string
  listed: boolean
  study: boolean
}
export const garments = ['Scarf', 'Shirt', 'Dress', 'Blouse', 'Kebaya'] as const
export const views = ['Front', 'Side', 'Back', 'Flat'] as const
export const palettes = ['Original', 'Sunset', 'Ocean', 'Mono'] as const
export const lookSchema = z
  .object({
    work: text,
    scope: audience,
    garment: z.enum(garments),
    view: z.enum(views),
    body: z.enum(['Classic', 'Full', 'Lean']),
    x: z.number().min(-100).max(100),
    y: z.number().min(-100).max(100),
    scale: z.number().min(40).max(220),
    angle: z.number().min(-180).max(180),
    repeat: z.boolean(),
    palette: z.enum(palettes),
  })
  .strict()
export type Look = z.infer<typeof lookSchema>
export function initial(
  work: Work,
  scope: Audience = work.commercial.allow.includes('preview') ? 'commercial' : 'personal',
): Look {
  return {
    work: work.id,
    scope,
    garment: 'Scarf',
    view: 'Front',
    body: 'Classic',
    x: 0,
    y: 0,
    scale: 100,
    angle: 0,
    repeat: false,
    palette: 'Original',
  }
}
export function allowed(w: Work, s: Audience, key: keyof typeof rights) {
  return w[s].allow.includes(key)
}
export function editable(w: Work) {
  return allowed(w, 'commercial', 'preview') || allowed(w, 'personal', 'preview')
}
export function restriction(w: Work, l: Look) {
  const can = (key: keyof typeof rights) => allowed(w, l.scope, key)
  if (l.work !== w.id || !can('preview')) return 'This preview is unavailable.'
  if (l.scope === 'commercial' && !can('commercial')) return 'Commercial use needs permission.'
  if (l.garment !== 'Scarf' && l.view === 'Flat') return 'Flat view is for scarves.'
  if (!can('placement') && (l.x || l.y)) return 'Placement is locked.'
  if (!can('scale') && l.scale !== 100) return 'Scale is locked.'
  if (!can('rotate') && l.angle) return 'Rotation is locked.'
  if (!can('repeat') && l.repeat) return 'Repeats are locked.'
  if (!can('recolour') && l.palette !== 'Original') return 'Original colours only.'
}
export type Project = { id: string; look: Look; shared?: string }
export const briefSchema = z.object({
  use: notes,
  method: z.enum(['Digital print', 'Screen print', 'Hand weaving']),
  quantity: z.int().min(1).max(5000),
  territory: text,
  months: z.int().min(1).max(60),
  changes: z.string().max(1500),
  sample: z.enum(['Garment', 'Textile']),
})
export type Brief = z.infer<typeof briefSchema>
export type Pricing = {
  currency: string
  feeBps: number
  sample: number
  unit: number
  delivery: number
  payoutDays: number
}
export type Quote = Pricing & { price: number; fee: number }
export type Revision = {
  number: number
  look: Look
  brief: Brief
  quote: Quote
  status: 'Submitted' | 'Changes requested' | 'Approved' | 'Declined'
  note: string
  created: string
  decided?: string
}
export type Sample = {
  version: number
  buyer: boolean
  artist: boolean
  note: string
  date: string
}
export const stages = ['Order placed', 'Printing', 'Finishing', 'Dispatched', 'Delivered'] as const
export type Run = { units: number; stage: number; date: string; sample: number }
export type Licence = {
  receipt: string
  date: string
  expires: string
  paidOut?: string
  revision: number
}
export type Commission = {
  id: string
  project: string
  buyer: string
  artist: string
  work: string
  revisions: Revision[]
  licence?: Licence
  payments: { event: string; date: string; result: 'failed' | 'success' }[]
  samples: Sample[]
  runs: Run[]
}
export type Message = {
  id: string
  kind: 'Custom work' | 'Misuse'
  artist: string
  sender: string
  message: string
  status: string
  work?: string
}
export type Data = {
  demo: boolean
  me: User | null
  works: Work[]
  artists: Artist[]
  saved: string[]
  projects: Project[]
  orders: Commission[]
  messages: Message[]
  share?: Look
  pricing: Pricing
}
export const money = (cents: number, currency = 'SGD') =>
  currency +
  ' ' +
  (cents / 100).toLocaleString('en', {
    minimumFractionDigits: cents % 100 ? 2 : 0,
    maximumFractionDigits: 2,
  })
export const feeFor = (price: number, bps: number) => Math.round((price * bps) / 10000)
export const pagesBase = process.env.NEXT_PUBLIC_PAGES_BASE || ''
export const browserPricing: Pricing = {
  currency: 'SGD',
  feeBps: 1000,
  sample: 3500,
  unit: 1800,
  delivery: 1200,
  payoutDays: 7,
}
export const localPreviews = new Map<string, string>()
export const preview = (id: string) =>
  pagesBase ? localPreviews.get(id) || pagesBase + '/media/' + id + '.webp' : '/media/' + id
export const thumbnail = (id: string) => (pagesBase ? preview(id) : preview(id) + '?small')
// The seed routes are exported as HTML. Browser-created IDs use the same
// fixed entry points on initial navigation and after a hard reload.
export const workHref = (id: string) =>
  pagesBase && z.uuid().safeParse(id).success ? '/work?item=' + id : '/work/' + id
export const artistHref = (id: string) =>
  pagesBase && z.uuid().safeParse(id).success ? '/artists?artist=' + id : '/artists/' + id
export const orderHref = (id: string) => (pagesBase ? '/orders?order=' + id : '/orders/' + id)
export const revisionHref = (id: string, project: string) =>
  (pagesBase ? orderHref(id) + '&revise=1&' : orderHref(id) + '/revise?') + 'project=' + project
export const projectHref = (id: string) =>
  pagesBase ? '/studio?project=' + encodeURIComponent(id) : '/studio/' + id
export function credit(w: Work) {
  return w.credit
}
export const regionSchema = z.object({
  crop: z.int().min(0).max(30),
  angle: z.int().min(-45).max(45),
  cleanup: z.boolean(),
  target: z.string().regex(/^#[a-f\d]{6}$/i),
  replace: z.string().regex(/^#[a-f\d]{6}$/i),
  layer: z.boolean(),
  tolerance: z.int().min(1).max(150),
})
export type Region = z.infer<typeof regionSchema>
export const emptyRegion: Region = {
  crop: 0,
  angle: 0,
  cleanup: false,
  target: '#203659',
  replace: '#af3524',
  layer: false,
  tolerance: 45,
}
