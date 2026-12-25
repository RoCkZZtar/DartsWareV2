import { expect, test } from '@playwright/test'

for (const width of [320, 1280]) {
  test(`Registrierung und anschließende Anmeldung bei ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 720 })
    await page.route('**/auth/register', route => {
      expect(route.request().postDataJSON()).toEqual({
        firstName: 'Max', lastName: 'Müller', password: 'test-password',
      })
      return route.fulfill({ status: 201, json: { id: 'max.muller', role: 'MEMBER' } })
    })
    await page.route('**/auth/login', route => {
      const { username, password } = route.request().postDataJSON()
      expect({ username, password }).toEqual({ username: 'max.muller', password: 'test-password' })
      return route.fulfill({ json: { username, expiresIn: 3600, accessToken: 'test-token', role: 'MEMBER' } })
    })

    await page.goto('/')
    await page.getByRole('button', { name: 'Login' }).click()
    await page.getByRole('button', { name: 'Registrieren' }).click()
    await expect(page.getByLabel('Vorname')).toBeFocused()
    await expect(page.locator('#login-panel')).toBeInViewport({ ratio: 1 })
    await page.getByLabel('Vorname').fill('Max')
    await page.getByLabel('Nachname').fill('Müller')
    await page.getByLabel('Passwort').fill('test-password')
    await page.getByRole('button', { name: 'Registrieren' }).click()

    await expect(page.locator('#login-panel').getByRole('status')).toContainText('max.muller')
    await expect(page.getByLabel('Benutzername')).toHaveValue('max.muller')
    await expect(page.getByLabel('Passwort')).toHaveValue('')
    await page.getByLabel('Passwort').fill('test-password')
    await page.getByRole('button', { name: 'Anmelden', exact: true }).click()
    await expect(page.getByRole('button', { name: 'max.muller', exact: true })).toBeVisible()
  })

  test(`Login und Abmeldung bei ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 720 })
    await page.route('**/auth/login', route => {
      const { username, password } = route.request().postDataJSON()
      if (username !== 'max' || password !== 'test') return route.fulfill({ status: 401 })
      return route.fulfill({ json: { username, expiresIn: 3600, accessToken: 'test-token' } })
    })
    await page.route('**/auth/logout', route => {
      expect(route.request().headers().authorization).toBe('Bearer test-token')
      return route.fulfill({ status: 204 })
    })
    await page.goto('/')
    const login = page.getByRole('button', { name: 'Login' })
    const username = page.getByLabel('Benutzername')
    const password = page.getByLabel('Passwort')
    await expect(login).toBeInViewport({ ratio: 1 })
    await login.click()
    await expect(username).toBeFocused()
    await expect(page.locator('#login-panel')).toBeInViewport({ ratio: 1 })
    await page.keyboard.press('Escape')
    await expect(login).toBeFocused()
    await expect(username).toBeHidden()
    await login.click()
    await page.getByRole('banner').click({ position: { x: 4, y: 4 } })
    await expect(username).toBeHidden()

    await login.click()
    await username.fill('max')
    await password.fill('falsch')
    await password.press('Enter')
    await expect(page.getByRole('alert')).toContainText('falsch')
    await expect(password).toHaveValue('')
    await password.fill('test')
    await page.getByRole('button', { name: 'Anmelden' }).click()
    const account = page.getByRole('button', { name: 'max', exact: true })
    await expect(account).toBeFocused()
    await page.goto('/ergebnisse')
    await account.click()
    await page.getByRole('button', { name: 'Abmelden' }).click()
    await expect(login).toBeVisible()
  })
}
