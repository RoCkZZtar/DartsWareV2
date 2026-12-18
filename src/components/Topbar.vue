<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import messages from './Topbar.i18n.json'
import LoginDropdown from './LoginDropdown.vue'
import type { Session } from '../api'
import dartMark from '../../assets/dart-mark.svg'

const { t } = useI18n({ useScope: 'local', messages })

defineProps<{
  title: string
  overview: boolean
  expanded: boolean
}>()

defineEmits<{ toggle: [], 'session-change': [session: Session | null] }>()
</script>

<template>
  <header class="topbar">
    <div class="navigation">
      <button
        id="sidebar-toggle"
        class="menu-toggle"
        type="button"
        aria-controls="sidebar-navigation"
        :aria-expanded="expanded"
        :aria-label="expanded ? t('collapseSidebar') : t('expandSidebar')"
        @click="$emit('toggle')"
      >
        <span class="burger-icon" aria-hidden="true"><span></span><span></span><span></span></span>
      </button>
      <h1 v-if="!overview">{{ title }}</h1>
    </div>
    <a class="brand-name" href="/" :aria-label="t('home')">
      <img class="dart-mark" :src="dartMark" alt="" aria-hidden="true" />
      <span>{{ t('brandPrefix') }}<b>{{ t('brandSuffix') }}</b></span>
    </a>
    <LoginDropdown @session-change="$emit('session-change', $event)" />
  </header>
</template>

<style scoped>
.topbar {
  position: sticky;
  top: 0;
  z-index: 30;
  grid-column: 1 / -1;
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 18px;
  min-width: 0;
  padding-inline: clamp(14px, 4vw, 68px);
  border-bottom: 3px double currentColor;
  background: var(--background);
}

.menu-toggle {
  justify-self: start;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  padding: 0;
  height: 44px;
  border: 0;
  background: transparent;
  color: inherit;
  cursor: pointer;
}

.menu-toggle:hover, .menu-toggle[aria-expanded='true'] {
  color: var(--accent);
}

.burger-icon { display: grid; width: 20px; gap: 5px; }
.burger-icon span { height: 1.5px; background: currentColor; }
.burger-icon span:last-child { width: 70%; }

.brand-name {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  color: inherit;
  font: bold 30px/1 var(--display);
  letter-spacing: -.055em;
  text-decoration: none;
}

.brand-name b { color: var(--accent); font-weight: inherit; }
.dart-mark {
  display: block;
  flex-shrink: 0;
  width: 36px;
  height: 36px;
}

.navigation {
  display: flex;
  align-items: center;
}

.navigation h1 {
  margin: 0;
  color: var(--muted);
  font: 500 13px/1.3 var(--display);
}

:focus-visible { outline: 2px solid var(--accent); outline-offset: 3px; }

@media (max-width: 600px) {
  .topbar { gap: 6px; }
  .brand-name { font-size: 24px; gap: 4px; }
  .dart-mark { width: 28px; height: 28px; }
  .navigation:has(h1) + .brand-name span { display: none; }
  .navigation h1 { font-size: 12px; }
  .menu-toggle { flex-shrink: 0; }
}

@media (max-width: 380px) {
  .topbar:has(h1) { grid-template-columns: auto auto minmax(0, 1fr); padding-inline: 8px; }
  .navigation h1 { max-width: 62px; overflow-wrap: anywhere; }
}
</style>
