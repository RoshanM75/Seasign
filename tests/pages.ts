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

const root = resolve('pages-site/out')
const prefix = '/Seasign/'
const types: Record<string, string> = {
  '.html': 'text/html',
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
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(base)
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390)
    assert.deepEqual(errors, [])
    console.log(
      'GitHub Pages verified:',
      routes.length,
      'routes, navigation, mobile cover, filters, bookmarks and saved project reload.',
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
