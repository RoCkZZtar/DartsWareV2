import { expect, test, type Page } from '@playwright/test'

async function mockResults(page: Page) {
  const match = { id: 21, heimTeamId: 1, auswaertsTeamId: 2, ergebnis: { heimLegs: 2, auswaertsLegs: 4 } }
  await page.route('**/teams', route => route.fulfill({ json: [
    { id: 1, name: 'ZumWohltäter 23', heimmannschaft: true }, { id: 2, name: 'DC Ruit', heimmannschaft: true },
    { id: 3, name: 'Gast', heimmannschaft: false },
    { id: 4, name: 'Gast Zwei', heimmannschaft: false },
    { id: 5, name: 'Ohne Partie', heimmannschaft: false },
    { id: 6, name: 'Ohne Staffel', heimmannschaft: false },
  ] }))
  await page.route('**/staffeln', route => route.fulfill({ json: [
    { id: 1, jahr: 2026, halbjahr: 2, ligaKuerzel: 'A', bezeichnung: 'West', teamIds: [1, 2, 3, 4, 5] },
  ] }))
  await page.route('**/staffeln/1/spielplan', route => route.fulfill({ json: [
    match, { id: 22, heimTeamId: 3, auswaertsTeamId: 1, ergebnis: null },
    { id: 23, heimTeamId: 3, auswaertsTeamId: 4, ergebnis: { heimLegs: 3, auswaertsLegs: 1, heimSaetze: 12, auswaertsSaetze: 6 } },
  ] }))
  await page.route('**/spiele/21/ergebnis', route => {
    expect(route.request().method()).toBe('PUT')
    expect(route.request().headers().authorization).toBe('Bearer token')
    match.ergebnis = route.request().postDataJSON()
    return route.fulfill({ json: match })
  })
}

test('korrigiert einen Sieg zum Remis und lädt den neuen Stand erneut', async ({ page }) => {
  await mockResults(page)
  await page.addInitScript(() => sessionStorage.setItem('dartsruit.session', JSON.stringify({
    username: 'admin', accessToken: 'token', role: 'ADMIN', expiresAt: Date.now() + 3600000,
  })))
  await page.goto('/ergebnisse')
  await page.getByRole('button', { name: 'Bearbeiten', exact: true }).click()
  await page.getByRole('button', { name: 'Ergebnis ändern' }).first().click()
  await page.getByLabel('Spiele', { exact: true }).fill('4:4')
  await page.getByLabel('Sätze', { exact: true }).fill('10:8')
  await page.getByRole('button', { name: 'Speichern' }).click()
  await expect(page.getByRole('status')).toHaveText('Ergebnis gespeichert.')
  const row = page.getByRole('row').filter({ has: page.getByRole('rowheader', { name: 'DC Ruit', exact: true }) })
  await expect(row.getByRole('cell')).toHaveText(['1', '1', '4:4', '8:10'])
  await page.reload()
  await expect(row.getByRole('cell')).toHaveText(['1', '1', '4:4', '8:10'])
})

test('behält die Eingabe, wenn ein älteres Backend nur den Spielstand bestätigt', async ({ page }) => {
  await mockResults(page)
  await page.route('**/spiele/21/ergebnis', route => route.fulfill({ json: {
    id: 21, ergebnis: { heimLegs: 3, auswaertsLegs: 2 },
  } }))
  await page.addInitScript(() => sessionStorage.setItem('dartsruit.session', JSON.stringify({
    username: 'admin', accessToken: 'token', role: 'ADMIN', expiresAt: Date.now() + 3600000,
  })))
  await page.goto('/ergebnisse')
  await page.getByRole('button', { name: 'Bearbeiten', exact: true }).click()
  await page.getByRole('button', { name: 'Ergebnis ändern' }).first().click()
  await page.getByLabel('Spiele', { exact: true }).fill('3:2')
  await page.getByLabel('Sätze', { exact: true }).fill('12:10')
  await page.getByRole('button', { name: 'Speichern' }).click()
  await expect(page.getByRole('status')).toContainText('nicht bestätigt')
  await expect(page.getByLabel('Sätze', { exact: true })).toHaveValue('12:10')
})

test.beforeEach(async ({ page }) => {
  await page.route('**/teams?heimmannschaft=true', route => route.fulfill({ json: [
    { id: 1, name: 'ZumWohltäter 23', heimmannschaft: true },
    { id: 2, name: 'DC Ruit', heimmannschaft: true },
  ] }))
})

test('zeigt auch mit alter Designauswahl das feste Layout', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('dartsruit-design', 'editorial'))
  await page.goto('/')
  await expect(page.locator('.gallery-heading')).toHaveCSS('background-color', 'rgb(255, 218, 54)')
  await page.locator('#sidebar-toggle').click()
  await expect(page.locator('.sidebar').getByRole('combobox')).toHaveCount(0)
})

test('klappt das Teams-Untermenue per Tastatur auf und zu', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Sidebar aufklappen' }).click()
  const teams = page.getByRole('button', { name: 'Teams', exact: true })
  const menu = page.getByRole('navigation', { name: 'Hauptnavigation' })
  const firstTeam = menu.getByRole('link', { name: 'ZumWohltäter 23' })
  const secondTeam = menu.getByRole('link', { name: 'DC Ruit' })
  await expect(firstTeam).toBeHidden()
  await teams.focus()
  await page.keyboard.press('Enter')
  await expect(teams).toHaveAttribute('aria-expanded', 'true')
  await expect(firstTeam).toBeVisible()
  await expect(secondTeam).toBeVisible()
  await expect(page).toHaveURL(/\/$/)
  await page.keyboard.press('Space')
  await expect(teams).toHaveAttribute('aria-expanded', 'false')
  await expect(firstTeam).toBeHidden()
  await expect(secondTeam).toBeHidden()
})

test('wechselt am Desktop zwischen allen Bereichen und über das Logo zurück', async ({ page }) => {
  await page.goto('/')

  const toggle = page.getByRole('button', { name: /^Sidebar/ })
  const navigation = page.getByRole('navigation', { name: 'Hauptnavigation' })
  const gallery = page.getByRole('region', { name: 'Zum Wohl' })

  await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  await expect(navigation).toBeHidden()
  await expect(gallery).toBeVisible()
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-expanded', 'true')
  await expect(navigation.getByRole('link', { name: 'Übersicht' })).toHaveAttribute('aria-current', 'page')

  await navigation.getByRole('button', { name: 'Teams', exact: true }).click()

  const sections = [
    { name: 'ZumWohltäter 23', url: /#zumwohltaeter-23$/ },
    { name: 'DC Ruit', url: /#dc-ruit$/ },
    { name: 'Ergebnisse', url: /\/ergebnisse$/ },
  ]

  for (const { name, url } of sections) {
    const link = navigation.getByRole('link', { name })
    await link.click()
    await expect(page).toHaveURL(url)
    await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible()
    await expect(page.getByRole('main', { name })).toBeVisible()
    if (name === 'Ergebnisse') await toggle.click()
    await expect(link).toHaveAttribute('aria-current', 'page')
    await expect(navigation.locator('[aria-current="page"]')).toHaveCount(1)
    await expect(gallery).toBeHidden()
  }

  await page.getByRole('link', { name: 'DartsRuit – Übersicht' }).click()
  await expect(page).toHaveURL(/\/$/)
  await toggle.click()
  await expect(navigation.getByRole('link', { name: 'Übersicht' })).toHaveAttribute('aria-current', 'page')
  await expect(gallery).toBeVisible()
})

test('öffnet einen Direktlink und folgt der Browser-Historie', async ({ page }) => {
  await page.goto('/#dc-ruit')
  await expect(page.getByRole('main', { name: 'DC Ruit' })).toBeVisible()

  await page.getByRole('button', { name: 'Sidebar aufklappen' }).click()
  const navigation = page.getByRole('navigation', { name: 'Hauptnavigation' })
  const teams = navigation.getByRole('link', { name: 'DC Ruit' })
  const results = navigation.getByRole('link', { name: 'Ergebnisse' })
  await expect(teams).toHaveAttribute('aria-current', 'page')
  await results.click()
  await expect(page).toHaveURL(/\/ergebnisse$/)

  await page.goBack()
  await expect(page).toHaveURL(/#dc-ruit$/)
  await expect(page.getByRole('main', { name: 'DC Ruit' })).toBeVisible()
  if (await navigation.isHidden()) await page.getByRole('button', { name: 'Sidebar aufklappen' }).click()
  await expect(teams).toHaveAttribute('aria-current', 'page')

  await page.goForward()
  await expect(page).toHaveURL(/\/ergebnisse$/)
  await expect(page.getByRole('main', { name: 'Ergebnisse' })).toBeVisible()
  if (await navigation.isHidden()) await page.getByRole('button', { name: 'Sidebar aufklappen' }).click()
  await expect(results).toHaveAttribute('aria-current', 'page')
})

test('laedt /ergebnisse direkt und nach Neuladen und navigiert zur Startseite zurueck', async ({ page }) => {
  await page.goto('/ergebnisse')
  await expect(page.getByRole('main', { name: 'Ergebnisse' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Ergebnisse', exact: true })).toBeVisible()
  await page.getByRole('link', { name: 'DartsRuit – Übersicht' }).click()
  await expect(page).toHaveURL(/\/$/)
  await expect(page.getByRole('region', { name: 'Zum Wohl' })).toBeVisible()
})

test('Uebersicht fuehrt von Ergebnisse zur Hauptseite mit Bildern', async ({ page }) => {
  await page.goto('/ergebnisse')
  await page.getByRole('button', { name: 'Sidebar aufklappen' }).click()
  const overview = page.getByRole('link', { name: 'Übersicht', exact: true })
  await expect(overview).toHaveAttribute('href', '/')
  await overview.click()
  await expect(page).toHaveURL(/\/$/)
  await expect(page.getByRole('region', { name: 'Zum Wohl' })).toBeVisible()
})

test('zeigt bei einem unbekannten URL-Abschnitt die Übersicht', async ({ page }) => {
  await page.goto('/#unbekannt')

  await expect(page.getByRole('main', { name: 'Übersicht' })
    .getByRole('heading', { name: 'Zum Wohl' })).toBeVisible()
})

test('schließt das per Tastatur geöffnete Menü mit Escape und gibt den Fokus zurück', async ({ page }) => {
  await page.goto('/')

  const toggle = page.getByRole('button', { name: /^Sidebar/ })
  const navigation = page.getByRole('navigation', { name: 'Hauptnavigation' })

  await page.keyboard.press('Tab')
  await expect(toggle).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(navigation).toBeVisible()
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: 'Login' })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(navigation.getByRole('link', { name: 'Übersicht' })).toBeFocused()

  await page.keyboard.press('Escape')
  await expect(navigation).toBeHidden()
  await expect(toggle).toHaveAttribute('aria-expanded', 'false')
  await expect(toggle).toBeFocused()
})

test.describe('Mobile Navigation', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })

  test('zeigt alle Staffelteams und wertet auch Partien zwischen Gastteams', async ({ page }) => {
    await mockResults(page)
    await page.goto('/')
    await page.getByRole('button', { name: 'Sidebar aufklappen' }).tap()
    await page.getByRole('link', { name: 'Ergebnisse', exact: true }).tap()
    await expect(page).toHaveURL(/\/ergebnisse$/)

    const table = page.getByRole('table')
    await expect(table.getByRole('rowheader')).toHaveText(['DC Ruit', 'Gast', 'Ohne Partie', 'Gast Zwei', 'ZumWohltäter 23'])
    const guest = table.getByRole('row').filter({ has: page.getByRole('rowheader', { name: 'Gast', exact: true }) })
    await expect(guest.getByRole('cell')).toHaveText(['1', '3', '3:1', '12:6'])
    const idle = table.getByRole('row').filter({ has: page.getByRole('rowheader', { name: 'Ohne Partie', exact: true }) })
    await expect(idle.getByRole('cell')).toHaveText(['0', '0', '0:0', '0:0'])
    await expect(page.getByRole('button', { name: 'Bearbeiten' })).toHaveCount(0)

    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
  })

  test('schließt nach Tippen auf die Abdeckung oder einen Menülink', async ({ page }) => {
    await page.goto('/')

    const toggle = page.getByRole('button', { name: /^Sidebar/ })
    const navigation = page.getByRole('navigation', { name: 'Hauptnavigation' })
    const backdrop = page.getByRole('button', { name: 'Menü schließen' })

    await toggle.tap()
    await expect(navigation).toBeVisible()
    await expect(backdrop).toBeVisible()
    // Der rechte Rand der Abdeckung liegt außerhalb der geöffneten Sidebar.
    const bounds = await backdrop.boundingBox()
    if (!bounds) throw new Error('Die Menüabdeckung ist nicht sichtbar.')
    await backdrop.tap({ position: { x: bounds.width - 12, y: 30 } })
    await expect(navigation).toBeHidden()
    await expect(backdrop).toBeHidden()
    await expect(toggle).toBeFocused()

    await toggle.tap()
    await navigation.getByRole('button', { name: 'Teams', exact: true }).tap()
    await expect(navigation).toBeVisible()
    await navigation.getByRole('link', { name: 'DC Ruit' }).tap()
    await expect(page).toHaveURL(/#dc-ruit$/)
    await expect(page.getByRole('main', { name: 'DC Ruit' })).toBeVisible()
    await expect(navigation).toBeHidden()
    await expect(backdrop).toBeHidden()
    await expect(toggle).toHaveAttribute('aria-expanded', 'false')
    await expect(toggle).toBeFocused()
  })
})
