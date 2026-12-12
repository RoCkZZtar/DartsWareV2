import { config, enableAutoUnmount, mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App.vue'
import { createAppI18n } from '../i18n'

enableAutoUnmount(afterEach)

beforeEach(() => {
  config.global.plugins = [createAppI18n()]
  window.history.replaceState(null, '', '/')
})

afterEach(() => {
  config.global.plugins = []
  vi.unstubAllGlobals()
})

describe('App-Navigation', () => {
  it('öffnet bei einem unbekannten URL-Abschnitt die Übersicht mit dem Karussell', () => {
    window.history.replaceState(null, '', '#unbekannt')
    const app = mount(App)

    expect(app.get('main').attributes('aria-label')).toBe('Übersicht')
    expect(app.get('main h1').text()).toBe('Unsere Bilder')
  })

  it('öffnet den Abschnitt aus der URL und reagiert auf einen Hashwechsel', async () => {
    window.history.replaceState(null, '', '#training')
    const app = mount(App)

    expect(app.get('header h1').text()).toBe('Training')
    expect(app.find('main h1').exists()).toBe(false)

    window.history.replaceState(null, '', '#statistiken')
    window.dispatchEvent(new HashChangeEvent('hashchange'))
    await nextTick()

    expect(app.get('main').attributes('aria-label')).toBe('Statistiken')
    expect(app.get('nav a[aria-current="page"]').attributes('href')).toBe('#statistiken')
  })

  it('schließt das Menü mit Escape und setzt den Fokus zurück', async () => {
    const app = mount(App, { attachTo: document.body })
    const toggle = app.get('#sidebar-toggle')
    await toggle.trigger('click')

    const link = app.get<HTMLAnchorElement>('nav a[href="#spielen"]')
    expect(link.isVisible()).toBe(true)
    link.element.focus()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await nextTick()

    expect(toggle.attributes('aria-expanded')).toBe('false')
    expect(link.isVisible()).toBe(false)
    expect(document.activeElement).toBe(toggle.element)
  })

  it.each([
    { layout: 'schmal', narrow: true, isOpen: 'false' },
    { layout: 'breit', narrow: false, isOpen: 'true' },
  ])('reagiert im Layout $layout passend auf die Menüauswahl', async ({ narrow, isOpen }) => {
    vi.stubGlobal('matchMedia', vi.fn((query: string) => ({
      matches: query === '(max-width: 600px)' && narrow,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })))
    const app = mount(App)
    const toggle = app.get('#sidebar-toggle')
    await toggle.trigger('click')

    const link = app.get('nav a[href="#spielen"]')
    // URL-Wechsel werden separat geprüft. Hier geht es um den Zustand des Menüs.
    link.element.dispatchEvent(new Event('click', { bubbles: true }))
    await nextTick()

    expect(toggle.attributes('aria-expanded')).toBe(isOpen)
  })
})
