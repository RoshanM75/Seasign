// Serve only the export, mounted at the GitHub project path. No Next server or route fallback.
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'
import { once } from 'node:events'
import { strict as assert } from 'node:assert'
import { existsSync } from 'node:fs'
import { chromium, expect } from '@playwright/test'
import { entries } from '../lib/traditions'
import { seed, studios } from '../lib/seed'
import { initial } from '../lib/model'

const root = resolve('pages-site/out')
const prefix = '/Seasign/'
const types: Record<string, string> = {
  '.html': 'text/html',
  '.wasm': 'application/wasm',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.txt': 'text/plain',
  '.woff2': 'font/woff2',
  '.webp': 'image/webp',
}
const server = createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url!, 'http://localhost').pathname)
  const file = resolve(root, path.slice(prefix.length) + (path.endsWith('/') ? 'index.html' : ''))
  if (path.startsWith(prefix) && file.startsWith(root + sep)) {
    const bytes = await readFile(file).catch(() => null)
    if (bytes) {
      res.setHeader('Content-Type', types[extname(file)] || 'application/octet-stream')
      res.end(bytes)
      return
    }
  }
  res.writeHead(404).end()
})

async function check() {
  const browser = await chromium.launch({
    executablePath:
      process.env.CHROMIUM_PATH ||
      (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
  })
  try {
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    const addr = server.address()
    assert(addr && typeof addr === 'object')
    const base = 'http://127.0.0.1:' + addr.port + prefix
    const page = await browser.newPage({ reducedMotion: 'reduce' })
    const errors: string[] = []
    page.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.status() + ' ' + r.url())
    })
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('request', (r) => {
      if (/^(blob:|data:)/.test(r.url())) return
      if (!r.url().startsWith(base) || !['GET', 'HEAD'].includes(r.method()))
        errors.push(r.method() + ' ' + r.url())
    })
    const routes = [
      '',
      'explore/',
      'artists/',
      'library/',
      'guide/',
      'studio/',
      'saved/',
      'account/',
      'orders/',
      'orders/new/',
      'workspace/',
      'workspace/upload/',
      'work/',
      ...seed('SGD').map((w) => 'work/' + w.id + '/'),
      ...studios.map((s) => 'artists/' + s.id + '/'),
      ...entries.map(([s]) => 'library/' + s + '/'),
    ]
    for (const route of routes) {
      const response = await page.goto(base + route)
      assert.equal(response?.status(), 200, route)
      await expect(page.locator('main')).toBeVisible()
      const links = await page
        .locator('a[href^="/"]')
        .evaluateAll((nodes) => nodes.map((a) => a.getAttribute('href')!.split(/[?#]/)[0]))
      for (const link of links)
        assert(
          routes.some((r) => link === prefix + r),
          route + ' → ' + link,
        )
    }
    await page.goto(base)
    await page.getByRole('button', { name: 'Cloth', exact: true }).click()
    await expect(page.getByRole('slider')).toHaveAttribute('aria-valuetext', '95% cloth')
    await page.getByRole('link', { name: 'Try a demo order' }).click()
    await expect(page.getByRole('heading', { name: 'From swatch to sample' })).toBeVisible()
    await page.getByRole('link', { name: 'Try in Studio' }).click()
    await expect(page.getByRole('button', { name: 'Request', exact: true })).toBeVisible()
    await page.goto(base)
    await page.getByRole('link', { name: 'Explore textiles' }).click()
    await page.getByRole('combobox', { name: 'Colour', exact: true }).selectOption('Indigo')
    await expect(page).toHaveURL(base + 'explore/?Colour=Indigo')
    await page.reload()
    await expect(page.getByText('1 textile', { exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Save Tide Study 03' }).click()
    await page.getByRole('link', { name: 'Tide Study 03' }).first().click()
    await page.getByRole('link', { name: 'Try in Studio' }).click()
    await page.getByLabel('Scale %', { exact: true }).fill('125')
    await page.getByRole('button', { name: 'Save project' }).click()
    await page.waitForURL('**/studio/?project=*')
    await page.reload()
    await expect(page.getByLabel('Scale %', { exact: true })).toHaveValue('125')
    await page.getByRole('link', { name: 'Saved', exact: true }).first().click()
    await expect(page.getByRole('button', { name: 'Remove Tide Study 03' })).toBeVisible()
    await page.getByRole('link', { name: /Open Scarf/ }).click()
    await expect(page.getByLabel('Scale %', { exact: true })).toHaveValue('125')
    // Exercise the complete commission using static files alone. Each side
    // must see the same revision and sample before production can proceed.
    const click = (name: string) =>
      page.getByRole('button', { name, exact: true }).click({ timeout: 6000 })
    await click('Request')
    await page.getByLabel('Intended use').fill('A run of 24 scarves')
    await click('Submit for approval')
    await page.waitForURL('**/orders/?order=*')
    const order = page.url()
    await click('Switch to artist')
    await page.getByLabel('Feedback').fill('Make the pattern a little smaller')
    await click('Request changes')
    await click('Switch to designer')
    await page.getByRole('link', { name: 'Revise in Studio' }).click()
    await page.getByLabel('Scale %', { exact: true }).fill('110')
    await click('Revise')
    await click('Resubmit request')
    await page.waitForURL(order)
    await expect(page.getByText('Revision 2 · Submitted')).toBeVisible()
    await click('Switch to artist')
    await click('Approve request')
    await click('Switch to designer')
    await page.getByRole('checkbox').check()
    await click('Simulate failure')
    await expect(page.getByRole('alert').filter({ hasText: 'Test payment failed' })).toBeVisible()
    await expect(page.getByText('Test licence & receipt')).toHaveCount(0)
    await page.getByRole('checkbox').check()
    await click('Simulate payment')
    await click('Replay test event')
    await expect(page.getByText('Already processed. No duplicate charge.')).toBeVisible()
    await click('Accept SGD 35 quote & order sample')
    await click('Approve sample v1')
    const produce = page.getByRole('button', { name: /Place test run/ })
    await expect(produce).toBeDisabled()
    await click('Switch to artist')
    await page.getByLabel('Feedback').fill('Refine the hem')
    await click('Request sample change')
    await click('Approve sample v2')
    await click('Switch to designer')
    await expect(produce).toBeDisabled()
    await click('Approve sample v2')
    await produce.click()
    await click('Simulate Printing')
    await expect(page.getByRole('heading', { name: 'Printing', exact: true })).toBeVisible()
    await page.reload()
    await expect(page.getByText(/Run 1 · 24 units · SGD 444 · Printing/)).toBeVisible()
    await click('Switch to artist')
    await page.getByRole('link', { name: 'Account' }).click()
    await page.getByRole('link', { name: 'Artist workspace' }).click()
    await expect(page.getByText('SGD 90 pending · SGD 0 paid')).toBeVisible()
    await click('Simulate payout')
    await expect(page.getByText('SGD 0 pending · SGD 90 paid')).toBeVisible()
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(base + 'account/?register=1')
    await expect(page.locator('input[type=password]')).toHaveCount(0)
    await page.getByLabel('Public artist or studio name').fill('Test atelier')
    await page.getByLabel('Public location').fill('Malaysia')
    await page.getByLabel('About your practice').fill('Colour experiments')
    await click('Create demo artist')
    await page.getByRole('link', { name: 'Add artwork' }).click()
    await page.locator('input[type=file]').setInputFiles('demo-assets/grove-print.webp')
    await page.getByLabel('Clean near-white background').check()
    await click('Create local preview')
    await expect(page.getByAltText('Local preview')).toHaveAttribute('src', /^data:image/)
    await click('Continue')
    for (const [label, text] of Object.entries({
      Title: 'Local sample',
      'Country of origin': 'Malaysia',
      Technique: 'Print',
      Colour: 'Ochre',
      'Motif or local name': 'Shape',
      Collection: 'Sketches',
      'Preferred attribution': 'Demo studio',
      Story: 'A test image',
    }))
      await page.getByLabel(label, { exact: true }).fill(text)
    await click('Continue')
    await page.getByLabel('personal Garment preview').check()
    await page.locator('input[type=number]').first().fill('50')
    await click('Continue')
    await page.getByRole('checkbox').check()
    await click('Publish on this device')
    await page.waitForURL('**/work/?item=*')
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Local sample', exact: true })).toBeVisible()
    await expect(page.getByAltText('Local sample', { exact: true }).first()).toHaveAttribute(
      'src',
      /^data:image/,
    )
    await page.getByRole('link', { name: 'Test atelier' }).first().click()
    await page.waitForURL('**/artists/?artist=*')
    await expect(page.getByRole('heading', { name: 'Test atelier' })).toBeVisible()
    await page.goto(base + 'account/')
    await click('Demo designer')
    await expect(page.getByRole('heading', { name: 'Demo designer', exact: true })).toBeVisible()
    await page.goto(base + 'explore/?Colour=Ochre')
    await expect(page.getByRole('link', { name: 'Local sample' }).first()).toBeVisible()
    await page.goto(base + 'account/')
    await click('Test atelier')
    await click('Unpublish')
    await expect(page.getByText(/Version 1 · Unlisted/)).toBeVisible()
    await page.goto(base + 'account/')
    await page.getByText('Reset browser demo').click()
    page.once('dialog', (dialog) => dialog.accept())
    await click('Erase demo data')
    await page.waitForURL(base)
    await page.reload()
    await expect(page.getByRole('link', { name: 'Share my artwork' })).toBeInViewport()
    await page.getByRole('link', { name: 'Try a demo order' }).click()
    await page.getByRole('link', { name: 'Try in Studio' }).click()
    await click('Request')
    await expect(page.getByLabel('Intended use')).toBeVisible()
    await page.goto(base + 'account/')
    await expect(page.getByText('No commissions yet.')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Test atelier' })).toHaveCount(0)
    await page.goto(base)
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390)
    // An existing Pages visitor keeps their old bookmarks and valid projects.
    const previous = await browser.newPage()
    await previous.addInitScript(
      (look) => {
        localStorage.setItem('swatches', JSON.stringify(['tide']))
        localStorage.setItem(
          '/Seasign:seasign-projects-v1',
          JSON.stringify([
            { id: crypto.randomUUID(), look: { ...look, scale: 119 } },
            { id: crypto.randomUUID(), look: { ...look, palette: 'Ocean' } },
          ]),
        )
      },
      initial(seed('SGD')[0]),
    )
    await previous.goto(base + 'saved/')
    await expect(previous.getByRole('button', { name: 'Remove Tide Study 03' })).toBeVisible()
    const scarf = previous.getByRole('link', { name: /Open Scarf/ })
    await expect(scarf).toHaveCount(1)
    await scarf.click()
    await expect(previous.getByLabel('Scale %', { exact: true })).toHaveValue('119')
    await previous.close()
    assert.deepEqual(errors, [])
    console.log(
      'GitHub Pages verified:',
      routes.length,
      'routes, bookmarks, saved projects, both roles, revisions, checkout, approvals, production, earnings and mobile artwork publication.',
    )
  } finally {
    await browser.close()
    server.close()
  }
}
check().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
