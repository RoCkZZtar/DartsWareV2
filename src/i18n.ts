import { createI18n } from 'vue-i18n'

export function createAppI18n() {
  return createI18n({ legacy: false, locale: 'de', fallbackLocale: 'de' })
}
