import { createApp } from 'vue'
import App from './App.vue'
import './neo.css'
import { createAppI18n } from './i18n'
import messages from '../index.i18n.json'

const i18n = createAppI18n()
i18n.global.setLocaleMessage('de', messages.de)
document.title = i18n.global.t('title')
createApp(App).use(i18n).mount('#app')
