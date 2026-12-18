import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { afterEach, expect, it, vi } from 'vitest'
import ScheduleCreator from '../components/ScheduleCreator.vue'
import { createAppI18n } from '../i18n'

enableAutoUnmount(afterEach)
afterEach(() => vi.unstubAllGlobals())

const now = new Date()
const jahr = now.getFullYear()
const halbjahr = now.getMonth() < 6 ? 1 : 2
const season = { jahr, halbjahr, saisonId: 9, ligaId: 1, ligaKuerzel: 'A' }
const first = { ...season, id: 41, bezeichnung: 'Staffel 1', teamIds: [1], anzahlSpiele: 0 }
const second = { ...season, id: 42, bezeichnung: 'Staffel 2', teamIds: [2], anzahlSpiele: 0 }
const games = [
  { id: 1, heimTeamId: 1, auswaertsTeamId: 3 },
  { id: 2, heimTeamId: 3, auswaertsTeamId: 1 },
]
const scheduled = { ...first, teamIds: [1, 3], anzahlSpiele: 2 }

async function openForm(overview: () => Response, detail: (request?: RequestInit) => Response) {
  vi.stubGlobal('fetch', vi.fn(async (path: string, request?: RequestInit) => {
    const url = new URL(path, location.origin)
    if (url.pathname === '/ligen') return Response.json([{ id: 1, kuerzel: 'A' }])
    if (url.pathname === '/teams') return Response.json([
      { id: 1, name: 'Ruit' }, { id: 2, name: 'Esslingen' }, { id: 3, name: 'Stuttgart' },
    ])
    if (url.pathname === '/staffeln' && url.searchParams.get('jahr') === String(jahr)
      && url.searchParams.get('halbjahr') === String(halbjahr)) return overview()
    if (url.pathname === '/staffeln/41/spielplan') return detail(request)
    throw new Error(path)
  }))
  const form = mount(ScheduleCreator, {
    props: { accessToken: 'test-token' },
    global: { plugins: [createAppI18n()] },
  })
  await flushPromises()
  return form
}

it('sendet nur die festen Teams der gewählten Staffel und die zusätzlich gewählten Teams', async () => {
  const overview = vi.fn()
    .mockReturnValueOnce(Response.json([first, second]))
    .mockReturnValueOnce(Response.json([scheduled, second]))
  const detail = vi.fn().mockReturnValue(Response.json(games, { status: 201 }))
  const form = await openForm(overview, detail)
  await form.get('[name=ligaId]').setValue('1')
  const teams = form.findAll<HTMLInputElement>('[name=teamIds]')
  const checked = () => teams.filter(team => team.element.checked).map(team => team.element.value)
  expect(checked()).toEqual(['1'])
  expect(teams.map(team => team.element.disabled)).toEqual([true, true, false])
  await form.get('[name=staffelId]').setValue('42')
  expect(checked()).toEqual(['2'])
  await form.get('[name=staffelId]').setValue('41')
  await teams[2]!.setValue(true)
  expect(form.get('button[type=submit]').attributes('disabled')).toBeUndefined()
  await form.get('form').trigger('submit')
  await flushPromises()
  expect(detail).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
    method: 'POST', body: JSON.stringify({ teamIds: [1, 3] }),
  }))
  expect(overview).toHaveBeenCalledTimes(2)
  expect(form.get('table button').text()).toBe('2 Spiele')
  expect(form.get<HTMLInputElement>('[name=teamIds][value="3"]').element.disabled).toBe(true)
})

it('sperrt bei fehlenden Belegungsdaten und lädt Spiele erst beim Aufklappen, mit erneutem Versuch', async () => {
  const overview = vi.fn()
    .mockReturnValueOnce(Response.json([{ ...first, teamIds: undefined }]))
    .mockReturnValueOnce(Response.json([scheduled, second]))
  const detail = vi.fn()
    .mockReturnValueOnce(new Response(null, { status: 503 }))
    .mockReturnValueOnce(Response.json(games))
  const form = await openForm(overview, detail)
  expect(form.get('[role=alert]').text()).toContain('Teamzuordnungen')
  expect(form.get<HTMLButtonElement>('[type=submit]').element.disabled).toBe(true)
  await form.get('form button[type=button]').trigger('click')
  await flushPromises()
  expect(detail).not.toHaveBeenCalled()
  await form.get('table button[aria-expanded]').trigger('click')
  await flushPromises()
  expect(form.get('table [role=alert]').text()).toContain('Spielplan')
  await form.get('table button:not([aria-expanded])').trigger('click')
  await flushPromises()
  expect(form.findAll('table table td').map(cell => cell.text())).toEqual(['Ruit', 'Stuttgart', 'Stuttgart', 'Ruit'])
})
