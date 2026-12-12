<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import messages from './Topbar.i18n.json'

const { t } = useI18n({ useScope: 'local', messages })

defineProps<{
  title: string
  overview: boolean
  expanded: boolean
}>()

defineEmits<{ toggle: [] }>()
</script>

<template>
  <header class="topbar">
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
    <a class="brand-name" href="#uebersicht" :aria-label="t('home')">
      <span class="flight-mark" aria-hidden="true"></span>
      <span>{{ t('brandPrefix') }}<b>{{ t('brandSuffix') }}</b></span>
    </a>
    <div class="location">
      <span class="location-mark" aria-hidden="true"></span>
      <span v-if="overview">{{ title }}</span>
      <h1 v-else>{{ title }}</h1>
    </div>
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
  border-bottom: 1px solid var(--line);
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
  color: #e7e5ef;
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
  font: 650 23px/1 var(--display);
  letter-spacing: -.055em;
  text-decoration: none;
}

.brand-name b { color: var(--accent); font-weight: inherit; }
.flight-mark {
  width: 25px;
  height: 27px;
  background: linear-gradient(140deg, #fff 10%, #a48bff 60%, #7773bd);
  clip-path: polygon(0 26%, 100% 0, 76% 34%, 21% 60%, 76% 40%, 9% 100%, 22% 64%);
}

.location {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 10px;
  color: var(--muted);
  font: 500 13px/1 var(--display);
}

.location h1 { margin: 0; font: inherit; }
.location-mark {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--accent);
  box-shadow: 0 0 9px #b798fb80;
}

:focus-visible { outline: 2px solid var(--accent); outline-offset: 3px; }

@media (max-width: 600px) {
  .topbar { gap: 12px; }
  .brand-name { font-size: 22px; gap: 6px; }
  .flight-mark { width: 22px; height: 25px; }
  .location { font-size: 12px; gap: 6px; }
}
</style>
