import { expect, test, type Locator } from '@playwright/test'

async function expectActiveImage(gallery: Locator, imageNumber: number, imageCount: number) {
  const activeImage = gallery.getByRole('img', { name: `DartsRuit – Bild ${imageNumber}` })
  const selectedButton = gallery.getByRole('button', { name: `Bild ${imageNumber} anzeigen` })

  await expect(gallery.getByRole('img')).toHaveCount(1)
  await expect(activeImage).toBeInViewport()
  await expect(activeImage).toHaveJSProperty('complete', true)
  await expect(activeImage).not.toHaveJSProperty('naturalWidth', 0)
  await expect(selectedButton).toHaveAttribute('aria-current', 'true')
  await expect(gallery.getByRole('status')).toHaveText(`Bild ${imageNumber} von ${imageCount}`)
}

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('navigation', { name: 'Bild auswählen' })).toBeVisible()
})

test('lädt das erste Bild und zeigt nach einem Klick das gewählte Bild', async ({ page }) => {
  const gallery = page.getByRole('region', { name: 'Unsere Bilder' })
  const pagination = gallery.getByRole('navigation', { name: 'Bild auswählen' })
  const imageCount = await pagination.getByRole('button').count()

  await expectActiveImage(gallery, 1, imageCount)
  await pagination.getByRole('button', { name: 'Bild 3 anzeigen' }).click()
  await expectActiveImage(gallery, 3, imageCount)
  await expect(pagination.getByRole('button', { name: 'Bild 1 anzeigen' })).not.toHaveAttribute('aria-current', 'true')
})

test('wechselt mit Pfeiltasten über beide Enden und springt mit Pos1 und Ende', async ({ page }) => {
  const gallery = page.getByRole('region', { name: 'Unsere Bilder' })
  const pagination = gallery.getByRole('navigation', { name: 'Bild auswählen' })
  const imageCount = await pagination.getByRole('button').count()
  const firstButton = pagination.getByRole('button', { name: 'Bild 1 anzeigen' })

  await firstButton.press('ArrowLeft')
  await expectActiveImage(gallery, imageCount, imageCount)
  await firstButton.press('ArrowRight')
  await expectActiveImage(gallery, 1, imageCount)
  await firstButton.press('End')
  await expectActiveImage(gallery, imageCount, imageCount)
  await firstButton.press('Home')
  await expectActiveImage(gallery, 1, imageCount)
  await expect(firstButton).toBeFocused()
})

test('bleibt bei kurzem Ziehen stehen und wechselt bei deutlichem Ziehen mit der Maus', async ({ page }) => {
  const gallery = page.getByRole('region', { name: 'Unsere Bilder' })
  const imageCount = await gallery.getByRole('button', { name: /^Bild \d+ anzeigen$/ }).count()
  const firstImage = gallery.getByRole('img', { name: 'DartsRuit – Bild 1' })
  await expectActiveImage(gallery, 1, imageCount)

  const bounds = await firstImage.boundingBox()
  if (!bounds) throw new Error('Das erste Bild ist nicht sichtbar.')
  const x = bounds.x + bounds.width / 2
  const y = bounds.y + bounds.height / 2

  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x - 10, y)
  await page.mouse.up()
  await expectActiveImage(gallery, 1, imageCount)

  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x - bounds.width / 3, y, { steps: 6 })
  await expect(gallery.getByRole('status')).toHaveText(`Bild 1 von ${imageCount}`)
  await page.mouse.up()
  await expectActiveImage(gallery, 2, imageCount)
})

test.describe('Mobiles Bilderkarussell', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })

  test('wechselt das Bild mit einer horizontalen Touch-Geste', async ({ page }) => {
    const gallery = page.getByRole('region', { name: 'Unsere Bilder' })
    const imageCount = await gallery.getByRole('button', { name: /^Bild \d+ anzeigen$/ }).count()
    const firstImage = gallery.getByRole('img', { name: 'DartsRuit – Bild 1' })
    await expectActiveImage(gallery, 1, imageCount)

    const bounds = await firstImage.boundingBox()
    if (!bounds) throw new Error('Das erste Bild ist nicht sichtbar.')
    const x = bounds.x + bounds.width * 0.7
    const y = bounds.y + bounds.height / 2
    const distance = bounds.width * 0.5

    // Chromium erzeugt aus der Touch-Eingabe die Pointer-Ereignisse des Browsers.
    const session = await page.context().newCDPSession(page)
    try {
      await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
      for (const fraction of [0.25, 0.5, 0.75, 1]) {
        await session.send('Input.dispatchTouchEvent', {
          type: 'touchMove',
          touchPoints: [{ x: x - distance * fraction, y }],
        })
      }
      await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    } finally {
      await session.detach()
    }

    await expectActiveImage(gallery, 2, imageCount)
  })
})
