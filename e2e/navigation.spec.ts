import { expect, test } from '@playwright/test'

test('behält das gewählte Design beim Seitenwechsel und Neuladen', async ({ page }) => {
  await page.goto('/')
  const menu = page.locator('#sidebar-toggle')
  const design = page.getByRole('combobox', { name: 'Design', exact: true })
  await menu.click()
  await expect(design).toHaveValue('neo')
  await design.selectOption('editorial')
  await page.getByRole('navigation', { name: 'Hauptnavigation' }).getByText('Ergebnisse').click()
  await page.reload()
  await expect(page.locator('.layout')).not.toHaveClass(/neo/)
  await menu.click()
  await expect(design).toHaveValue('editorial')
  await design.selectOption('neo')
  await expect(page.locator('.layout')).toHaveClass(/neo/)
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

  test('zeigt beide Ligatabellen nach Auswahl von Ergebnisse', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'Sidebar aufklappen' }).tap()
    await page.getByRole('link', { name: 'Ergebnisse', exact: true }).tap()
    await expect(page).toHaveURL(/\/ergebnisse$/)

    await expect(page.getByText('Beispieldaten', { exact: true })).toBeVisible()
    const clubRows = [
      { team: 'ZumWohltäter 23', scores: ['3', '6', '18:6', '40:18'] },
      { team: 'DC Ruit', scores: ['3', '4', '14:10', '32:26'] },
    ]

    for (const { team, scores } of clubRows) {
      const table = page.getByRole('table', { name: team, exact: true })
      await expect(table).toBeVisible()
      await expect(table.getByRole('columnheader')).toHaveText(['Name', 'Spiele', 'Punkte', 'Sets', 'Legs'])
      const clubRow = table.getByRole('row').filter({
        has: page.getByRole('rowheader', { name: team, exact: true }),
      })
      await expect(clubRow.getByRole('cell')).toHaveText(scores)
    }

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
