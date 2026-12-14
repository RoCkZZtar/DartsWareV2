import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import LoginDropdown from '../components/LoginDropdown.vue'
import { createAppI18n } from '../i18n'

afterEach(() => {
  sessionStorage.clear()
  vi.unstubAllGlobals()
})

describe('Rollenanzeige bei der Anmeldung', () => {
  it.each([
    { role: 'MEMBER', label: null },
    { role: 'TEAM_LEADER', label: 'Teamleader' },
    { role: 'ADMIN', label: 'admin' },
    { role: 'HAUPTADMIN', label: 'Hauptadmin' },
  ])('zeigt die Rolle $role nach Login und erneutem Laden', async ({ role, label }) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ username: 'max', accessToken: 'token', expiresIn: 3600, role }),
    }))
    const options = { global: { plugins: [createAppI18n()] } }
    const wrapper = mount(LoginDropdown, options)
    await wrapper.get('.toggle').trigger('click')
    await wrapper.get('input[name="username"]').setValue('max')
    await wrapper.get('input[name="password"]').setValue('test')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    const check = (component: typeof wrapper) => {
      expect(component.get('.account-name').text()).toBe('max')
      expect(component.find('.badge').exists()).toBe(label !== null)
      if (label) {
        expect(component.get('.badge').text()).toBe(label)
        expect(component.find('.toggle .badge').exists()).toBe(false)
      }
    }
    check(wrapper)
    wrapper.unmount()
    const restored = mount(LoginDropdown, options)
    check(restored)
    restored.unmount()
  })
})
