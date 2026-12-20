import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from '../App.vue'
import { createAppI18n } from '../i18n'

afterEach(() => {
  sessionStorage.clear()
  vi.unstubAllGlobals()
})

describe('Admin-Navigation', () => {
  it.each(['MEMBER', 'TEAM_LEADER', 'ADMIN', 'HAUPTADMIN'])('zeigt den Reiter passend zur Rolle %s', async (role) => {
    sessionStorage.setItem('dartsruit.session', JSON.stringify({ username: 'max', accessToken: 'token', expiresAt: Date.now() + 3600000, role }))
    const app = mount(App, { global: { plugins: [createAppI18n()] } })
    await flushPromises()
    expect(app.find('.icon-admin').exists()).toBe(role === 'ADMIN' || role === 'HAUPTADMIN')
    expect(app.find('a[href="/#liga-erstellen"]').exists()).toBe(role === 'HAUPTADMIN')
    if (role === 'HAUPTADMIN') {
      await app.get('#sidebar-toggle').trigger('click')
      await app.get('.submenu-toggle:has(.icon-admin)').trigger('click')
      expect(app.get('a[href="/#liga-erstellen"]').isVisible()).toBe(true)
    }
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
