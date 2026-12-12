import { enableAutoUnmount, mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import PictureCarousel from '../components/PictureCarousel.vue'
import { createAppI18n } from '../i18n'

enableAutoUnmount(afterEach)

function mountCarousel() {
  const carousel = mount(PictureCarousel, { global: { plugins: [createAppI18n()] } })
  return {
    carousel,
    activeButton: () => carousel.get('button[aria-current="true"]'),
    activeImage: () => carousel.get('[aria-hidden="false"] img'),
    status: () => carousel.get('[role="status"]').text(),
  }
}

function setupDrag() {
  const view = mountCarousel()
  const frame = view.carousel.get('.picture-frame').element
  Object.defineProperties(frame, {
    clientWidth: { value: 500 },
    setPointerCapture: { value: vi.fn() },
  })

  function pointer(type: string, clientX: number, pointerType = 'mouse') {
    frame.dispatchEvent(new PointerEvent(type, {
      bubbles: true,
      isPrimary: true,
      pointerId: 1,
      pointerType,
      clientX,
    }))
    return nextTick()
  }

  return { ...view, pointer }
}

describe('Bilderkarussell', () => {
  it('zeigt ein Startbild und wechselt über die Bildpunkte ohne sichtbare Pfeile', async () => {
    const { carousel, activeButton, activeImage, status } = mountCarousel()
    const dots = carousel.findAll('nav button')

    expect(activeImage().attributes('alt')).toBe('DartsRuit – Bild 1')
    expect(carousel.findAll('button')).toHaveLength(dots.length)
    await carousel.get('button[aria-label="Bild 3 anzeigen"]').trigger('click')

    expect(activeButton().attributes('aria-label')).toBe('Bild 3 anzeigen')
    expect(activeImage().attributes('alt')).toBe('DartsRuit – Bild 3')
    expect(status()).toBe(`Bild 3 von ${dots.length}`)
  })

  it('wechselt per Tastatur zum ersten, letzten und über das Ende hinaus', async () => {
    const { carousel, activeButton } = mountCarousel()
    const dots = carousel.findAll('nav button')
    const lastLabel = `Bild ${dots.length} anzeigen`

    await activeButton().trigger('keydown', { key: 'ArrowLeft' })
    expect(activeButton().attributes('aria-label')).toBe(lastLabel)
    await carousel.get('.slide-track').trigger('transitionend')
    await activeButton().trigger('keydown', { key: 'ArrowRight' })
    expect(activeButton().attributes('aria-label')).toBe('Bild 1 anzeigen')
    await carousel.get('.slide-track').trigger('transitionend')

    await activeButton().trigger('keydown', { key: 'End' })
    expect(activeButton().attributes('aria-label')).toBe(lastLabel)
    await activeButton().trigger('keydown', { key: 'Home' })
    expect(activeButton().attributes('aria-label')).toBe('Bild 1 anzeigen')
  })

  it.each(['mouse', 'touch'])('folgt einer Ziehbewegung mit %s und rastet beim Loslassen ein', async (pointerType) => {
    const { carousel, activeImage, pointer } = setupDrag()
    const track = carousel.get<HTMLElement>('.slide-track').element
    const initialTransform = track.style.transform

    await pointer('pointerdown', 250, pointerType)
    await pointer('pointermove', 150, pointerType)
    expect(track.style.transform).not.toBe(initialTransform)
    expect(activeImage().attributes('alt')).toBe('DartsRuit – Bild 1')

    await pointer('pointerup', 150, pointerType)
    expect(activeImage().attributes('alt')).toBe('DartsRuit – Bild 2')
  })

  it.each([
    { endEvent: 'pointerup', endX: 240 },
    { endEvent: 'pointercancel', endX: 150 },
    { endEvent: 'lostpointercapture', endX: 150 },
  ])('setzt eine abgebrochene oder kurze Geste bei $endEvent zurück', async ({ endEvent, endX }) => {
    const { carousel, activeImage, pointer } = setupDrag()
    const track = carousel.get<HTMLElement>('.slide-track').element
    const initialTransform = track.style.transform
    await pointer('pointerdown', 250)
    await pointer('pointermove', endX)
    await pointer(endEvent, endX)

    expect(track.style.transform).toBe(initialTransform)
    expect(activeImage().attributes('alt')).toBe('DartsRuit – Bild 1')
  })
})
