import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, expect, it, vi } from 'vitest'
import TeamAdmin from '../components/TeamAdmin.vue'
import { createAppI18n } from '../i18n'

afterEach(() => { vi.unstubAllGlobals() })

// jsdom unterstützt die nativen Dialogmethoden noch nicht.
Object.assign(HTMLDialogElement.prototype, {
  showModal(this: HTMLDialogElement) { this.open = true },
  close(this: HTMLDialogElement) { this.open = false },
})

it('legt Teams an und zeigt nur die Spieler des ausgewählten Teams', async () => {
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(Response.json([{ id: 1, name: 'Bulls' }]))
    .mockResolvedValueOnce(new Response(null, { status: 409 }))
    .mockResolvedValueOnce(Response.json({ id: 2, name: 'Falke' }))
    .mockResolvedValueOnce(Response.json(['Max']))
    .mockResolvedValueOnce(Response.json(['Eva']))
  vi.stubGlobal('fetch', fetchMock)
  const view = mount(TeamAdmin, {
    props: { accessToken: 'token' }, global: { plugins: [createAppI18n()] },
  })
  await flushPromises()
  await view.get('header button').trigger('click')
  const dialog = view.get('dialog')
  expect(dialog.element.open).toBe(true)
  expect(view.find('select').exists()).toBe(true)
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
  await view.get('section section input').setValue('Max')
  await view.get('section section form').trigger('submit')
  await flushPromises()
  expect(fetchMock).toHaveBeenLastCalledWith(expect.stringMatching(/teams\/2\/spieler$/),
    expect.objectContaining({ method: 'POST', body: '{"name":"Max"}' }))
  expect(view.get('ul').text()).toBe('Max')
  await view.get('select').setValue('1')
  await flushPromises()
  expect(view.get('ul').text()).toBe('Eva')
  view.unmount()
})
