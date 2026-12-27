import { test, expect, type Page } from '@playwright/test'
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const link = (page: Page, name: string) => page.getByRole('link', { name, exact: true })
async function action(page: Page, name: string) {
  const response = page.waitForResponse(
    (r) => r.url().endsWith('/api') && r.request().method() === 'POST',
  )
  await button(page, name).click()
  const result = await response
  expect(result.ok(), await result.text()).toBeTruthy()
  return await result.json()
}
async function direct(page: Page, data: object) {
  return page.request.post('/api', { headers: { 'x-seasign': '1' }, data })
}
test('guest seam, editor, both roles, terms, sample revision and test production', async ({
  page,
  browser,
}) => {
  const artist = await browser.newPage({ baseURL: 'http://127.0.0.1:3117' })
  const errors: string[] = []
  for (const p of [page, artist]) p.on('pageerror', (err) => errors.push(err.message))
  await page.goto('/')
  const seam = page.getByRole('slider', { name: 'Reveal cloth' })
  await seam.focus()
  await seam.press('ArrowLeft')
  await expect(seam).toHaveAttribute('aria-valuetext', '18% cloth')
  await button(page, 'Cloth').click()
  await expect(seam).toHaveAttribute('aria-valuetext', '95% cloth')
  await button(page, 'Feature Ember Lines').click()
  await expect(link(page, 'Ember Lines')).toBeVisible()
  await button(page, 'Feature Tide Study 03').click()
  await link(page, 'Tide Study 03').click()
  await expect(page.getByText(/Keep original colours/)).toBeVisible()
  await link(page, 'Try in Studio').click()
  await expect(page.getByLabel('Colour')).toBeDisabled()
  await expect(page.getByText(/No file downloads/)).toBeVisible()
  await button(page, '3D').click()
  await expect(page.getByText(/3D unavailable/)).toBeVisible()
  await page.getByLabel('Scale %', { exact: true }).fill('130')
  await page.getByText('Advanced', { exact: true }).click()
  await page.getByLabel('Move X', { exact: true }).fill('15')
  await button(page, 'Sign in & save').click()
  await page.waitForURL(/\/studio\/.+/)
  const project = page.url().split('/').at(-1)
  await page.reload()
  await expect(page.getByLabel('Scale %', { exact: true })).toHaveValue('130')
  await expect(page.getByText(/Malaysia · Brush painting/)).toBeVisible()
  await expect(page.getByLabel('Move X', { exact: true })).toHaveValue('15')
  const denied = await direct(page, {
    action: 'save',
    id: project,
    look: {
      work: 'tide',
      garment: 'Scarf',
      scope: 'commercial',
      view: 'Front',
      body: 'Classic',
      scale: 100,
      x: 0,
      y: 0,
      angle: 0,
      repeat: false,
      palette: 'Ocean',
    },
  })
  expect(denied.status()).toBe(403)
  expect((await page.request.get('/media/tide?type=original')).status()).toBe(403)
  await button(page, 'Request').click()
  await page.getByLabel('Intended use').fill('A run of 24 scarves')
  const order = await action(page, 'Submit for approval')
  await page.waitForURL('**/orders/' + order.id)
  const url = page.url()
  await artist.goto('/account')
  await action(artist, 'Studio 03')
  await artist.waitForURL('**/workspace')
  await artist.goto(url)
  await artist.getByLabel('Feedback').fill('Move 10 left')
  await action(artist, 'Request changes')
  await page.reload()
  await link(page, 'Revise in Studio').click()
  await page.getByText('Advanced', { exact: true }).click()
  await page.getByLabel('Move X', { exact: true }).fill('5')
  await button(page, 'Revise').click()
  await action(page, 'Resubmit request')
  await page.waitForURL(url)
  await artist.reload()
  await expect(artist.getByText('Revision 2 · Submitted')).toBeVisible()
  await action(artist, 'Approve request')
  await page.reload()
  await page.getByRole('checkbox').check()
  await action(page, 'Simulate failure')
  await expect(page.getByRole('alert').filter({ hasText: 'Test payment' })).toContainText('failed')
  await page.getByRole('checkbox').check()
  await action(page, 'Simulate payment')
  await action(page, 'Replay test event')
  await artist.goto('/workspace')
  await expect(artist.getByText('SGD 90 pending · SGD 0 paid')).toBeVisible()
  await action(artist, 'Simulate payout')
  await expect(artist.getByText('SGD 0 pending · SGD 90 paid')).toBeVisible()
  await action(page, 'Accept SGD 35 quote & order sample')
  await action(page, 'Approve sample v1')
  await expect(page.getByRole('button', { name: /Place test run/ })).toBeDisabled()
  await artist.goto(url)
  await artist.getByLabel('Feedback').fill('Turn the hem')
  await action(artist, 'Request sample change')
  await action(artist, 'Approve sample v2')
  await page.reload()
  await expect(page.getByRole('button', { name: /Place test run/ })).toBeDisabled()
  await action(page, 'Approve sample v2')
  await page.getByRole('button', { name: /Place test run/ }).click()
  await expect(page.getByText('0 licensed units remaining.')).toBeVisible()
  await action(page, 'Simulate Printing')
  await expect(page.getByText(/Run 1 · 24 units · SGD 444 · Printing/)).toBeVisible()
  expect(errors).toEqual([])
  await artist.close()
})
test('register, upload, recover draft, publish, filter and revoke', async ({ page, browser }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/account?register=1')
  await page.getByLabel('Public artist or studio name').fill('Test atelier')
  await page.getByLabel('Public location').fill('Kuala Lumpur')
  await page.getByLabel('About your practice').fill('Colour experiments')
  await page.getByLabel('Password ·').fill('test-only-123')
  await action(page, 'Create local account')
  await link(page, 'Add artwork').click()
  await page.locator('input[type=file]').setInputFiles('demo-assets/grove-print.webp')
  const upload = await action(page, 'Create private preview')
  await expect(page.getByAltText('Private preview')).toBeVisible()
  await button(page, 'Continue').click()
  await page.getByLabel('Title').fill('ឧទាហរណ៍ Test')
  await page.reload()
  await expect(page.getByLabel('Title')).toHaveValue('ឧទាហរណ៍ Test')
  for (const [label, text] of Object.entries({
    'Country of origin': 'Malaysia',
    Technique: 'Print',
    Colour: 'Ochre',
    'Motif or local name': 'Shape',
    Collection: 'Sketches',
    'Preferred attribution': 'Test artist',
    Story: 'Test image',
  }))
    await page.getByLabel(label, { exact: true }).fill(text)
  await button(page, 'Continue').click()
  for (const field of await page.locator('input[type=number]').all()) await field.fill('50')
  await button(page, 'Continue').click()
  await page.getByRole('checkbox').check()
  const { id } = await action(page, 'Publish artwork')
  await page.waitForURL('**/work/' + id)
  const guest = await browser.newPage({ baseURL: 'http://127.0.0.1:3117' })
  expect((await guest.request.get('/media/' + upload.id)).status()).toBe(404)
  expect((await guest.request.get('/media/' + id + '?type=original')).status()).toBe(403)
  expect((await guest.request.get('/media/' + id)).status()).toBe(200)
  await guest.goto('/explore')
  await guest.getByLabel('Country').selectOption('Malaysia')
  await guest.getByRole('combobox', { name: 'Colour', exact: true }).selectOption('Ochre')
  await expect(guest.getByText('1 textile', { exact: true })).toBeVisible()
  await guest.getByRole('link', { name: 'ឧទាហរណ៍ Test' }).first().click()
  await guest.waitForURL('**/work/' + id)
  await expect(guest.getByText('View only', { exact: true }).last()).toBeVisible()
  await expect(link(guest, 'Try in Studio')).toHaveCount(0)
  await guest.goBack()
  await guest.waitForURL('**/explore?**')
  await expect(guest.getByRole('combobox', { name: 'Colour', exact: true })).toHaveValue('Ochre')
  await page.goto('/workspace')
  await action(page, 'Unpublish')
  expect((await guest.request.get('/media/' + id)).status()).toBe(404)
  await guest.close()
})
test('responsive cover, gallery, credit and Studio controls', async ({ page }) => {
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 960 })
    for (const path of [
      '/',
      '/explore',
      '/work/tide',
      '/studio',
      '/artists',
      '/library',
      '/account',
      '/saved',
    ]) {
      await page.goto(path)
      await page.evaluate(() => document.fonts.ready)
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
        path,
      ).toBeLessThanOrEqual(width)
      if (path === '/') {
        await expect(link(page, 'Explore textiles')).toBeInViewport()
        await expect(link(page, 'Share my artwork')).toBeInViewport()
        await expect(page.getByRole('slider')).toBeInViewport()
        const seam = page.getByRole('slider')
        const box = (await seam.boundingBox())!
        await page.mouse.move(box.x + 20, box.y + 90)
        await page.mouse.down()
        await page.mouse.move(width * 0.54, box.y + 90, { steps: 5 })
        await page.mouse.up()
        await expect(seam).not.toHaveAttribute('aria-valuetext', '13% cloth')
      }
    }
  }
})
