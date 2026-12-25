import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, expect, it, vi } from 'vitest'
import TeamAdmin from '../components/TeamAdmin.vue'
import { createAppI18n } from '../i18n'

afterEach(() => { vi.unstubAllGlobals() })

it('bearbeitet beim Heimteam einen vorhandenen Titel mit seiner bisherigen ID', async () => {
  const team = { id: 8, name: 'Ruit', heimmannschaft: true }
  const award = { id: 12, teamId: 8, titel: 'Pokal', position: 2, jahr: 2026, halbjahr: 2, saisonId: 3 }
  const fetchMock = vi.fn(async (url: string, options: RequestInit) => {
    if (url === '/teams') return Response.json([team])
    if (url.endsWith('/spieler/auswahl')) return Response.json([])
    if (url.endsWith('/spieler')) return Response.json(['Eva'])
    if (url === '/erfolge?teamId=8') return Response.json([award, { ...award, id: 13, teamId: null, titel: 'Verein' }])
    if (url === '/erfolge/12' && options.method === 'PUT') return Response.json({ ...award, titel: 'Ligapokal' })
    throw new Error(url)
  })
  vi.stubGlobal('fetch', fetchMock)
  const view = mount(TeamAdmin, { props: { accessToken: 'token' }, global: { plugins: [createAppI18n()] } })
  await flushPromises()
  await view.get('.team-option').trigger('click')
  await flushPromises()
  const titles = view.get('.titles')
  expect(view.text()).toContain('Eva')
  expect(titles.findAll('li')).toHaveLength(1)
  await titles.get('li button').trigger('click')
  await titles.get('input').setValue('Ligapokal')
  await titles.get('form').trigger('submit')
  await flushPromises()
  expect(fetchMock).toHaveBeenCalledWith('/erfolge/12', expect.objectContaining({
    method: 'PUT', headers: expect.objectContaining({ Authorization: 'Bearer token' }),
    body: JSON.stringify({ titel: 'Ligapokal', position: 2, jahr: 2026, halbjahr: 2, teamId: 8 }),
  }))
  expect(titles.get('li strong').text()).toBe('Ligapokal')
  view.unmount()
})

// jsdom unterstützt die nativen Dialogmethoden noch nicht.
Object.assign(HTMLDialogElement.prototype, {
  showModal(this: HTMLDialogElement) { this.open = true },
  close(this: HTMLDialogElement) { this.open = false },
})

it('listet Heim- und Gastmannschaften, legt Teams an und zeigt den ausgewählten Kader', async () => {
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(Response.json([
      { id: 1, name: 'Bulls', heimmannschaft: false },
      { id: 3, name: 'Darts Ruit', heimmannschaft: true, strasse: 'Markt', hausnummer: '2', plz: '73760', ort: 'Ostfildern' },
    ]))
    .mockResolvedValueOnce(new Response(null, { status: 409 }))
    .mockResolvedValueOnce(Response.json({ id: 2, name: 'Falke' }))
    .mockResolvedValueOnce(Response.json([
      { id: 1, name: 'Bulls', heimmannschaft: false },
      { id: 3, name: 'Darts Ruit', heimmannschaft: true },
      { id: 2, name: 'Falke', heimmannschaft: false },
    ]))
    .mockResolvedValueOnce(Response.json([]))
    .mockResolvedValueOnce(Response.json([{ username: 'max.bauer', firstName: 'Max', lastName: 'Bauer' }]))
    .mockResolvedValueOnce(Response.json(['Max Bauer (max.bauer)']))
    .mockResolvedValueOnce(Response.json(['Eva']))
    .mockResolvedValueOnce(Response.json([]))
  vi.stubGlobal('fetch', fetchMock)
  const view = mount(TeamAdmin, {
    props: { accessToken: 'token' }, global: { plugins: [createAppI18n()] },
  })
  await flushPromises()
  const teams = view.get('.team-list')
  expect(teams.findAll('strong').map(name => name.text())).toEqual(['Bulls', 'Darts Ruit'])
  expect(teams.findAll('.team-type').map(type => type.text())).toEqual(['Gastmannschaft', 'Heimmannschaft'])
  expect(teams.findAll('.team-address')[1]?.text()).toBe('Markt 2, 73760 Ostfildern')
  await view.get('header button').trigger('click')
  const dialog = view.get('dialog')
  expect(dialog.element.open).toBe(true)
  const data = { name: 'Adler', plz: '01234', ort: 'Dresden', strasse: 'Markt', hausnummer: '1a', heimmannschaft: true }
  for (const [field, value] of Object.entries(data)) {
    await dialog.get(`[name="${field}"]`).setValue(value)
  }
  await dialog.get('form').trigger('submit')
  await flushPromises()
  expect(dialog.element.open).toBe(true)
  expect(dialog.get('[role=alert]').text()).toContain('bereits vergeben')
  await dialog.get('[name=name]').setValue('Falke')
  await view.get('form').trigger('submit')
  await flushPromises()
  expect(fetchMock.mock.calls[1]![1]).toMatchObject({ method: 'PUT', body: JSON.stringify(data) })
  expect(dialog.element.open).toBe(false)
  expect(teams.get('[aria-pressed="true"] strong').text()).toBe('Falke')
  const playerPicker = view.get('section section select')
  expect(playerPicker.findAll('option').map(option => option.text())).toEqual([
    'Spieler auswählen', 'Max Bauer (max.bauer)',
  ])
  await playerPicker.setValue('max.bauer')
  await view.get('section section form').trigger('submit')
  await flushPromises()
  expect(fetchMock).toHaveBeenLastCalledWith(expect.stringMatching(/teams\/2\/spieler$/),
    expect.objectContaining({ method: 'POST', body: '{"username":"max.bauer"}' }))
  expect(view.get('section section ul').text()).toBe('Max Bauer (max.bauer)')
  expect(view.find('section section select').exists()).toBe(false)
  await teams.get('li:first-child button').trigger('click')
  await flushPromises()
  expect(teams.get('[aria-pressed="true"] strong').text()).toBe('Bulls')
  expect(fetchMock).toHaveBeenCalledWith(expect.stringMatching(/teams\/1\/spieler\/auswahl$/), expect.anything())
  expect(view.get('section section ul').text()).toBe('Eva')
  view.unmount()
})

it('blättert durch die vollständige Teamliste in der Reihenfolge des Servers', async () => {
  const teams = Array.from({ length: 11 }, (_, i) => ({
    id: i + 1, name: `Team ${String.fromCharCode(65 + i)}`, heimmannschaft: i % 2 === 0,
  }))
  const fetchMock = vi.fn(async () => Response.json(teams))
  vi.stubGlobal('fetch', fetchMock)
  const view = mount(TeamAdmin, { props: { accessToken: 'token' }, global: { plugins: [createAppI18n()] } })
  await flushPromises()
  const names = () => view.findAll('.team-list strong').map(name => name.text())
  const pages = view.get('.team-pages')
  const previous = pages.get('button:first-child')
  const next = pages.get('button:last-child')

  expect(names()).toEqual(teams.slice(0, 10).map(team => team.name))
  expect(previous.attributes('aria-disabled')).toBe('true')
  await next.trigger('click')
  expect(names()).toEqual(['Team K'])
  expect(pages.get('[role="status"]').text()).toBe('Seite 2 von 2')
  expect(next.attributes('aria-disabled')).toBe('true')
  await next.trigger('click')
  expect(names()).toEqual(['Team K'])
  const search = view.get('input[type=search]')
  await search.setValue(' team B ')
  expect(names()).toEqual(['Team B'])
  await search.setValue('unbekannt')
  expect(names()).toEqual([])
  expect(view.text()).toContain('Keine Teams gefunden.')
  await search.setValue('')
  expect(names()).toEqual(teams.slice(0, 10).map(team => team.name))
  await view.get('.team-pages button:last-child').trigger('click')
  await view.get('.team-pages button:first-child').trigger('click')
  expect(names()).toEqual(teams.slice(0, 10).map(team => team.name))
  expect(fetchMock).toHaveBeenCalledExactlyOnceWith('/teams', expect.anything())
  view.unmount()
})
