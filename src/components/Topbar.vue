<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import messages from './Topbar.i18n.json'

const { t } = useI18n({ useScope: 'local', messages })

defineProps<{
  title: string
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
    <a class="brand-name" href="#uebersicht" :aria-label="t('home')">{{ t('brandPrefix') }}<span>{{ t('brandSuffix') }}</span></a>
    <h1 v-if="title">{{ title }}</h1>
  </header>
</template>

<style scoped>
.topbar {
  position: sticky;
  top: 0;
  z-index: 30;
  grid-column: 1 / -1;
  display: flex;
  align-items: center;
  gap: 0;
  min-width: 0;
  min-height: var(--topbar-height);
  padding: 16px 15px;
  border-bottom: 1px solid var(--line);
  background: #fff;
}

.menu-toggle {
  display: grid;
  flex: 0 0 44px;
  width: 44px;
  height: 44px;
  place-items: center;
  padding: 0;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: #214f37;
  cursor: pointer;
}

.menu-toggle:hover {
  background: #f0f5ef;
}

.menu-toggle:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: -3px;
}

.burger-icon {
  display: grid;
  gap: 4px;
  width: 20px;
}

.burger-icon span {
  height: 2px;
  border-radius: 2px;
  background: currentColor;
}

.brand-name {
  flex-shrink: 0;
  color: inherit;
  font-size: 21px;
  font-weight: 750;
  letter-spacing: -0.055em;
  text-decoration: none;
}

.brand-name span {
  color: var(--accent);
}

.brand-name:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 4px;
}

.topbar h1 {
  margin: 0 0 0 28px;
  font-size: clamp(20px, 2.5vw, 27px);
  font-weight: 700;
  letter-spacing: -0.045em;
  overflow-wrap: anywhere;
}

@media (max-width: 600px) {
  .topbar {
    padding: 10px 8px;
  }

  .topbar h1 {
    min-width: 0;
    margin-left: 16px;
    font-size: 16px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}
</style>
