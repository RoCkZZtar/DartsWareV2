import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, expect, it, vi } from 'vitest'
import TeamAdmin from '../components/TeamAdmin.vue'
import { createAppI18n } from '../i18n'

afterEach(() => { vi.unstubAllGlobals() })

it('legt Teams an und zeigt nur die Spieler des ausgewählten Teams', async () => {
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(Response.json([{ id: 1, name: 'Bulls' }]))
    .mockResolvedValueOnce(Response.json({ id: 2, name: 'Adler' }))
    .mockResolvedValueOnce(Response.json(['Max']))
    .mockResolvedValueOnce(Response.json(['Eva']))
  vi.stubGlobal('fetch', fetchMock)
  const view = mount(TeamAdmin, {
    props: { accessToken: 'token' }, global: { plugins: [createAppI18n()] },
  })
  await flushPromises()
  await view.get('header button').trigger('click')
  await view.get('input').setValue('Adler')
  await view.get('form').trigger('submit')
  await flushPromises()
  expect(fetchMock.mock.calls[1]![1]).toMatchObject({ method: 'PUT', body: '{"name":"Adler"}' })
  await view.get('input').setValue('Max')
  await view.get('form').trigger('submit')
  await flushPromises()
  expect(fetchMock).toHaveBeenLastCalledWith(expect.stringMatching(/teams\/2\/spieler$/),
    expect.objectContaining({ method: 'POST', body: '{"name":"Max"}' }))
  expect(view.get('ul').text()).toBe('Max')
  await view.get('select').setValue('1')
  await flushPromises()
  expect(view.get('ul').text()).toBe('Eva')
  view.unmount()
})
