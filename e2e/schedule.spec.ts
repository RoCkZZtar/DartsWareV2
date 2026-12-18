import { expect, test, type Page } from '@playwright/test'

async function login(page: Page, path: string, role = 'HAUPTADMIN') {
  await page.route('**/auth/login', route => route.fulfill({
    json: { username: 'max', accessToken: 'test-token', expiresIn: 3600, role },
  }))
  await page.goto(path)
  await page.getByRole('button', { name: 'Login' }).click()
  await page.getByLabel('Benutzername').fill('max')
  await page.getByLabel('Passwort').fill('test')
  await page.getByRole('button', { name: 'Anmelden' }).click()
  await expect(page.getByRole('button', { name: 'max', exact: true })).toBeVisible()
}

test('ein Admin kann die Spielplanseite auch per Direktlink nicht öffnen', async ({ page }) => {
  await login(page, '/#liga-erstellen', 'ADMIN')
  await expect(page.getByRole('main', { name: 'Übersicht' })).toBeVisible()
  await expect(page.locator('main form')).toHaveCount(0)
})

test('sperrt die Auswahl bei unvollständiger Saison und prüft beim erneuten Laden alle Ligen', async ({ page }) => {
  const now = new Date()
  const season = { jahr: now.getFullYear(), halbjahr: now.getMonth() < 6 ? 1 : 2 }
  await page.route('**/ligen', route => route.fulfill({ json: [{ id: 1, kuerzel: 'A' }, { id: 2, kuerzel: 'B' }] }))
  await page.route('**/teams', route => route.fulfill({ json: [
    { id: 1, name: 'Ruit' }, { id: 2, name: 'Esslingen' }, { id: 3, name: 'Stuttgart' },
  ] }))
  await page.route('**/staffeln', route => route.fulfill({ json: [
    { ...season, id: 11, ligaId: 1, bezeichnung: 'West' },
    { ...season, id: 22, ligaId: 2, bezeichnung: 'Ost' },
  ] }))
  await page.route('**/staffeln/11/spielplan', route => route.fulfill({ json: [] }))
  let fails = true
  await page.route('**/staffeln/22/spielplan', route => route.fulfill(fails ? { status: 503 } : {
    json: [{ id: 1, heimTeamId: 1, auswaertsTeamId: 2 }, { id: 2, heimTeamId: 2, auswaertsTeamId: 1 }],
  }))
  await login(page, '/#liga-erstellen')
  await expect(page.getByRole('alert')).toContainText('Teamzuordnungen')
  await expect(page.getByRole('button', { name: 'Spielplan erstellen' })).toBeDisabled()
  fails = false
  await page.getByRole('button', { name: 'Erneut laden' }).click()
  await page.locator('[name=ligaId]').selectOption('1')
  await expect(page.locator('[name=staffelId]')).toHaveValue('11')
  await expect(page.getByRole('checkbox', { name: /Ruit.*Liga B · Ost/ })).toBeDisabled()
  await expect(page.getByRole('checkbox', { name: /Esslingen/ })).toBeDisabled()
  await expect(page.getByRole('checkbox', { name: 'Stuttgart' })).toBeEnabled()
  await expect(page.getByRole('rowheader')).toHaveText(['A', 'B'])
})

for (const width of [320, 1024]) {
  test(`Spielplan mit neuer Staffel und erneutem Versuch bei ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 720 })
    await page.route('**/ligen', route => route.fulfill({ json: [{ id: 8, kuerzel: 'B' }, { id: 9, kuerzel: 'C' }] }))
    await page.route('**/teams', route => route.fulfill({ json: [
      { id: 7, name: 'Ruit' }, { id: 12, name: 'Esslingen' }, { id: 15, name: 'Stuttgart' },
    ] }))
    let created = 0
    const group = { ligaId: 8, jahr: 2028, halbjahr: 2, bezeichnung: 'Nord' }
    const games = [
      { id: 1, heimTeamId: 7, auswaertsTeamId: 15 },
      { id: 2, heimTeamId: 15, auswaertsTeamId: 7 },
    ]
    let scheduled = false
    await page.route('**/staffeln', route => {
      const request = route.request()
      if (request.method() === 'GET') return route.fulfill({ json: created ? [{ ...group, id: 42 }] : [] })
      expect(request.headers().authorization).toBe('Bearer test-token')
      expect(request.postDataJSON()).toEqual(group)
      created++
      return route.fulfill({ status: 201, json: { ...request.postDataJSON(), id: 42 } })
    })
    await page.route('**/staffeln/42/spielplan', route => {
      const request = route.request()
      if (request.method() === 'GET') return route.fulfill({ json: scheduled ? games : [] })
      expect(request.method()).toBe('POST')
      expect(request.headers().authorization).toBe('Bearer test-token')
      if (request.postDataJSON().teamIds.includes(12)) return route.fulfill({ status: 409 })
      expect(request.postDataJSON()).toEqual({ teamIds: [7, 15] })
      scheduled = true
      return route.fulfill({ status: 201, json: games })
    })

    await login(page, '/')
    await page.getByRole('button', { name: 'Sidebar aufklappen' }).click()
    await page.getByRole('button', { name: 'Admin', exact: true }).click()
    await page.getByRole('link', { name: 'Liga erstellen' }).click()
    await page.locator('[name=ligaId]').selectOption('8')
    await page.locator('[name=jahr]').fill('2028')
    await page.locator('[name=halbjahr]').selectOption('2')
    await page.getByLabel('Staffelname').fill(' Nord ')
    await page.getByLabel('Ruit', { exact: true }).check()
    const submit = page.getByRole('button', { name: 'Spielplan erstellen' })
    await expect(submit).toBeDisabled()
    await page.getByLabel('Esslingen').check()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    await submit.click()
    await expect(page.getByRole('alert')).toContainText('Die Staffel wurde angelegt')
    await expect(page.getByRole('cell', { name: 'Noch offen' })).toBeVisible()
    await page.getByLabel('Esslingen').uncheck()
    await page.getByLabel('Stuttgart').check()
    await submit.click()
    const overview = page.getByRole('table', { name: 'Angelegte Ligen · 2. Halbjahr 2028' })
    await expect(overview.getByRole('rowheader')).toHaveText('B')
    await expect(overview.getByText('Nord')).toBeVisible()
    await expect(overview.getByText('Ruit')).toBeVisible()
    const expand = overview.getByRole('button', { name: '2 Spiele' })
    await expand.click()
    const plan = page.getByRole('table', { name: 'Liga B · Nord' })
    await expect(plan.getByRole('cell')).toHaveText(['Ruit', 'Stuttgart', 'Stuttgart', 'Ruit'])
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    await expand.click()
    await expect(plan).toBeHidden()
    await page.locator('[name=ligaId]').selectOption('9')
    const ruit = page.getByRole('checkbox', { name: /Ruit/ })
    await expect(ruit).toBeDisabled()
    await expect(page.getByRole('checkbox', { name: /Stuttgart/ })).toBeDisabled()
    await expect(page.getByRole('checkbox', { name: 'Esslingen' })).toBeEnabled()
    await expect(submit).toBeDisabled()
    await page.reload()
    await page.locator('[name=jahr]').fill('2028')
    await page.locator('[name=halbjahr]').selectOption('2')
    await expect(expand).toBeVisible()
    await expect(ruit).toBeDisabled()
    await page.locator('[name=halbjahr]').selectOption('1')
    await expect(ruit).toBeEnabled()
    await ruit.check()
    await page.locator('[name=halbjahr]').selectOption('2')
    await expect(ruit).toBeDisabled()
    await expect(ruit).not.toBeChecked()
    expect(created).toBe(1)
  })
}
