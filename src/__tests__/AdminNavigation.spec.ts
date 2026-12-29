import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from '../App.vue'
import { createAppI18n } from '../i18n'

afterEach(() => {
  history.replaceState(null, '', '/')
  sessionStorage.clear()
  vi.unstubAllGlobals()
})

describe('Admin-Navigation', () => {
  it.each(['MEMBER', 'TEAM_LEADER', 'ADMIN', 'HAUPTADMIN'])('zeigt den Reiter passend zur Rolle %s', async (role) => {
    sessionStorage.setItem('dartsruit.session', JSON.stringify({ username: 'max', accessToken: 'token', expiresAt: Date.now() + 3600000, role }))
    const app = mount(App, { global: { plugins: [createAppI18n()] } })
    await flushPromises()
    expect(app.find('.icon-admin').exists()).toBe(role === 'ADMIN' || role === 'HAUPTADMIN')
    expect(app.find('a[href="/#admin-nutzerrechte"]').exists()).toBe(role === 'ADMIN' || role === 'HAUPTADMIN')
    expect(app.find('a[href="/#liga-erstellen"]').exists()).toBe(role === 'HAUPTADMIN')
    if (role === 'HAUPTADMIN') {
      await app.get('#sidebar-toggle').trigger('click')
      await app.get('.submenu-toggle:has(.icon-admin)').trigger('click')
      expect(app.get('a[href="/#liga-erstellen"]').isVisible()).toBe(true)
    }
    app.unmount()
  })

  it.each(['MEMBER', 'TEAM_LEADER'])('sperrt den Direktlink zu Nutzerrechten für %s', async role => {
    history.replaceState(null, '', '/#admin-nutzerrechte')
    sessionStorage.setItem('dartsruit.session', JSON.stringify({
      username: 'max', accessToken: 'token', expiresAt: Date.now() + 3600000, role,
    }))
    const fetchMock = vi.fn(async () => Response.json([]))
    vi.stubGlobal('fetch', fetchMock)
    const app = mount(App, { global: { plugins: [createAppI18n()] } })
    await flushPromises()
    expect(app.find('.user-role-admin').exists()).toBe(false)
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith('/teams?heimmannschaft=true', expect.anything())
    app.unmount()
  })

  it.each([
    { role: 'ADMIN', grant: 'TEAM_LEADER', label: 'Teamleiter', options: ['', 'MEMBER', 'TEAM_LEADER'] },
    { role: 'HAUPTADMIN', grant: 'ADMIN', label: 'Admin', options: ['', 'MEMBER', 'TEAM_LEADER', 'ADMIN'] },
  ])('speichert erlaubte Nutzerrollen als $role', async ({ role, grant, label, options }) => {
    history.replaceState(null, '', '/#admin-nutzerrechte')
    sessionStorage.setItem('dartsruit.session', JSON.stringify({
      username: 'max', accessToken: 'token', expiresAt: Date.now() + 3600000, role,
    }))
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(Response.json([]))
      .mockResolvedValueOnce(new Response(null, { status: 403 }))
      .mockResolvedValueOnce(Response.json({ id: 'eva.klein', role: grant }))
    vi.stubGlobal('fetch', fetchMock)
    const app = mount(App, { global: { plugins: [createAppI18n()] } })
    await flushPromises()
    const form = app.get('.role-form')
    expect(form.findAll('option').map(option => option.element.value)).toEqual(options)
    await form.get('input').setValue(' eva.klein ')
    await form.get('select').setValue(grant)
    await form.trigger('submit')
    await flushPromises()
    expect(app.get('.user-role-admin [role=alert]').text()).toContain('keine Berechtigung')
    expect(form.get('select').element.value).toBe(grant)
    await form.trigger('submit')
    await flushPromises()
    expect(fetchMock).toHaveBeenLastCalledWith('/users/eva.klein/role', expect.objectContaining({
      method: 'PATCH',
      headers: expect.objectContaining({ Authorization: 'Bearer token' }),
      body: JSON.stringify({ role: grant }),
    }))
    expect(app.get('.user-role-admin [role=status]').text()).toBe(`eva.klein hat jetzt die Rolle „${label}“.`)
    app.unmount()
  })

  it('aktualisiert den Reiter beim An- und Abmelden', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(Response.json([])).mockResolvedValueOnce({
      ok: true, json: async () => ({ username: 'max', accessToken: 'token', expiresIn: 3600, role: 'ADMIN' }),
    }).mockResolvedValueOnce({ ok: true }))
    const app = mount(App, { global: { plugins: [createAppI18n()] } })
    expect(app.find('a[href="/#admin-teams"]').exists()).toBe(false)
    await app.get('.toggle').trigger('click')
    await app.get('input[name="username"]').setValue('max')
    await app.get('input[name="password"]').setValue('test')
    await app.get('form').trigger('submit')
    await flushPromises()
    expect(app.find('a[href="/#admin-teams"]').exists()).toBe(true)
    await app.get('.toggle').trigger('click')
    await app.get('form').trigger('submit')
    await flushPromises()
    expect(app.find('a[href="/#admin-teams"]').exists()).toBe(false)
    app.unmount()
  })
})
