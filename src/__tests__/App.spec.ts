import { config, enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App.vue'
import { createAppI18n } from '../i18n'

enableAutoUnmount(afterEach)

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    const award = { id: 1, saisonId: 7, jahr: 2026, halbjahr: 2 }
    if (url.endsWith('/erfolge?teamId=1')) return Response.json([
      { ...award, titel: 'Sommerturnier', position: 4, teamId: 1 },
      { ...award, id: 2, titel: 'Vereinspokal', position: 1, teamId: null },
    ])
    if (url.endsWith('/erfolge?teamId=2')) return Response.json([
      { ...award, titel: 'Wintercup', position: 2, teamId: 2 },
    ])
    if (url.endsWith('/teams/1/spielerstatistik')) return Response.json({
      jahr: 2026, halbjahr: 2, spieler: [{ name: 'Eva', spiele: null, legs: null }],
    })
    if (url.endsWith('/teams/2/spielerstatistik')) return Response.json({
      jahr: 2026, halbjahr: 2, spieler: [{ name: 'Max Bauer', spiele: 3, legs: 7 }],
    })
    if (url.includes('/erfolge?')) return Response.json([])
    return Response.json([
      { id: 1, name: 'ZumWohltäter 23', heimmannschaft: true },
      { id: 2, name: 'DC Ruit', heimmannschaft: true },
    ])
  }))
  config.global.plugins = [createAppI18n()]
  window.history.replaceState(null, '', '/')
})

afterEach(() => {
  config.global.plugins = []
  vi.unstubAllGlobals()
})

describe('App-Navigation', () => {
  it('oeffnet die Ergebnisse direkt unter /ergebnisse', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json([])))
    window.history.replaceState(null, '', '/ergebnisse')
    const app = mount(App)

    expect(app.get('header h1').text()).toBe('Ergebnisse')
    expect(app.get('main').attributes('aria-label')).toBe('Ergebnisse')
    await flushPromises()
    expect(app.get('main').text()).toContain('keine Staffeln mit Heimmannschaften')
    expect(app.get('nav a[aria-current="page"]').attributes('href')).toBe('/ergebnisse')
    expect(app.get('.brand-name').attributes('href')).toBe('/')
    expect(app.get('nav a[href="/"]').text()).toBe('Übersicht')
  })

  it('klappt Teams auf und zu, ohne die Seite zu wechseln oder die Sidebar zu schliessen', async () => {
    const app = mount(App, { attachTo: document.body })
    await flushPromises()
    await app.get('#sidebar-toggle').trigger('click')
    const teams = app.get('button[aria-controls="submenu-teams"]')
    const submenu = app.get('#submenu-teams')

    expect(teams.attributes('aria-expanded')).toBe('false')
    expect(submenu.isVisible()).toBe(false)
    await teams.trigger('click')
    expect(teams.attributes('aria-expanded')).toBe('true')
    expect(submenu.isVisible()).toBe(true)
    expect(submenu.findAll('a').map(link => link.text())).toEqual(['Alle Heimmannschaften', 'ZumWohltäter 23', 'DC Ruit'])
    expect(app.get('#sidebar-toggle').attributes('aria-expanded')).toBe('true')
    expect(app.get('main h1').text()).toBe('Zum Wohl')

    await teams.trigger('click')
    expect(submenu.isVisible()).toBe(false)
  })

  it('blättert und sucht in der öffentlichen Teamübersicht', async () => {
    const teams = Array.from({ length: 11 }, (_, i) => ({
      id: i + 1, name: `Team ${String.fromCharCode(65 + i)}`, heimmannschaft: true,
    }))
    vi.stubGlobal('fetch', vi.fn(async () => Response.json(teams)))
    window.history.replaceState(null, '', '#teams')
    const app = mount(App)
    await flushPromises()
    expect(app.findAll('.team-index li')).toHaveLength(10)
    await app.get('.team-pages button:last-child').trigger('click')
    expect(app.findAll('.team-index li').map(team => team.text())).toEqual(['Team K'])
    await app.get('.team-index input[type=search]').setValue(' TEAM b ')
    expect(app.findAll('.team-index li').map(team => team.text())).toEqual(['Team B'])
    expect(app.find('.team-pages').exists()).toBe(false)
  })

  it('zeigt ein weiteres Heimteam mit der gespeicherten Adresse', async () => {
    const fetchTeams = vi.fn(async (url: string) => Response.json(url.includes('/erfolge?') ? [] : [
      { id: 42, name: 'Adler', heimmannschaft: true, strasse: 'Markt', hausnummer: '2', plz: '01234', ort: 'Ruit' },
      { id: 43, name: 'Gast', heimmannschaft: false },
    ]))
    vi.stubGlobal('fetch', fetchTeams)
    window.history.replaceState(null, '', '#team-42')
    const app = mount(App)
    await flushPromises()
    expect(fetchTeams).toHaveBeenCalledWith(expect.stringMatching(/teams\?heimmannschaft=true$/), expect.anything())
    expect(app.get('main h2').text()).toBe('Adler')
    expect(app.get('main').text()).toContain('Markt 2, 01234 Ruit')
    expect(app.get('.cabinet').text()).toContain('Noch keine Erfolge erfasst.')
    expect(app.find('a[href="/#team-43"]').exists()).toBe(false)

    window.history.replaceState(null, '', '#team-43')
    window.dispatchEvent(new HashChangeEvent('hashchange'))
    await flushPromises()
    expect(app.find('.cabinet').exists()).toBe(false)
    expect(fetchTeams).not.toHaveBeenCalledWith(
      expect.stringMatching(/erfolge\?teamId=43$/), expect.anything(),
    )
  })

  it.each([
    { id: 'zumwohltaeter-23', label: 'ZumWohltäter 23' },
    { id: 'dc-ruit', label: 'DC Ruit' },
  ])('oeffnet das Team $label aus einem Direktlink', async ({ id, label }) => {
    window.history.replaceState(null, '', `#${id}`)
    const app = mount(App)
    await flushPromises()
    await app.get('#sidebar-toggle').trigger('click')

    expect(app.get('header h1').text()).toBe(label)
    expect(app.get('button[aria-controls="submenu-teams"]').attributes('aria-expanded')).toBe('true')
    expect(app.get('nav a[aria-current="page"]').attributes('href')).toBe(`/#${id}`)
    expect(app.get(`nav a[href="/#${id}"]`).isVisible()).toBe(true)
  })

  it('zeigt pro Mannschaft die passende Vitrine, Galerie und Tabelle', async () => {
    window.history.replaceState(null, '', '#zumwohltaeter-23')
    const app = mount(App)
    await flushPromises()
    expect(app.get('main table caption').text()).toBe('ZumWohltäter 23')
    expect(app.get('.cabinet').text()).toContain('Sommerturnier')
    expect(app.findAll('.player-statistics tbody th, .player-statistics tbody td').map(cell => cell.text()))
      .toEqual(['Eva', '–', '–'])
    expect(app.get('.cabinet').text()).toContain('4. Platz · 2026 · 2. Halbjahr')
    expect(app.get('.cabinet').text()).toContain('Vereinserfolg')
    expect(app.findAll('.cabinet li')).toHaveLength(2)
    expect(app.findAll('.cabinet svg')).toHaveLength(1)
    const photo = app.get('.photos img')
    const first = photo.attributes('alt')
    await app.get('button[aria-label="Vorheriges Bild"]').trigger('click')
    expect(photo.attributes('alt')).toContain('Flight')
    await app.get('.photos').trigger('keydown', { key: 'ArrowRight' })
    expect(photo.attributes('alt')).toBe(first)
    await app.get('button[aria-label="Nächstes Bild"]').trigger('click')
    expect(photo.attributes('alt')).toContain('Bull')

    window.history.replaceState(null, '', '#dc-ruit')
    window.dispatchEvent(new HashChangeEvent('hashchange'))
    await nextTick()
    expect(app.get('.photos img').attributes('alt')).toBe(first)
    await flushPromises()
    expect(app.get('.cabinet').text()).toContain('Wintercup')
    expect(app.get('.cabinet').text()).not.toContain('Sommerturnier')
    expect(app.get('main table caption').text()).toBe('DC Ruit')
    const playerTable = app.get('.player-statistics')
    expect(playerTable.text()).toContain('2. Halbjahr 2026')
    expect(playerTable.findAll('thead th').map(cell => cell.text())).toEqual(['Name', 'Spiele', 'Legs'])
    expect(playerTable.findAll('tbody th, tbody td').map(cell => cell.text())).toEqual(['Max Bauer', '3', '7'])
  })

  it('öffnet bei einem unbekannten URL-Abschnitt die Übersicht mit dem Karussell', () => {
    window.history.replaceState(null, '', '#unbekannt')
    const app = mount(App)

    expect(app.get('main').attributes('aria-label')).toBe('Übersicht')
    expect(app.get('main h1').text()).toBe('Zum Wohl')
  })

  it('öffnet den Abschnitt aus der URL und reagiert auf einen Hashwechsel', async () => {
    window.history.replaceState(null, '', '#dc-ruit')
    const app = mount(App)

    await flushPromises()
    expect(app.get('header h1').text()).toBe('DC Ruit')
    expect(app.find('main h1').exists()).toBe(false)

    window.history.replaceState(null, '', '#ergebnisse')
    window.dispatchEvent(new HashChangeEvent('hashchange'))
    await nextTick()

    expect(app.get('main').attributes('aria-label')).toBe('Ergebnisse')
    expect(app.get('nav a[aria-current="page"]').attributes('href')).toBe('/ergebnisse')
  })

  it('schließt das Menü mit Escape und setzt den Fokus zurück', async () => {
    const app = mount(App, { attachTo: document.body })
    const toggle = app.get('#sidebar-toggle')
    await toggle.trigger('click')

    const link = app.get<HTMLAnchorElement>('nav a[href="/ergebnisse"]')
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

    const link = app.get('nav a[href="/ergebnisse"]')
    // URL-Wechsel werden separat geprüft. Hier geht es um den Zustand des Menüs.
    link.element.dispatchEvent(new Event('click', { bubbles: true }))
    await nextTick()

    expect(toggle.attributes('aria-expanded')).toBe(isOpen)
  })
})
