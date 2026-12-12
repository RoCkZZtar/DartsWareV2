<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import messages from './SidebarNav.i18n.json'

const { t } = useI18n({ useScope: 'local', messages })

defineProps<{
  sections: readonly { id: string; label: string }[]
  activeSectionId: string
  expanded: boolean
}>()
defineEmits<{ navigate: [] }>()
</script>

<template>
  <aside v-show="expanded" class="sidebar">
    <nav id="sidebar-navigation" class="navigation" :aria-label="t('navigation')">
      <ul>
        <li v-for="section in sections" :key="section.id">
          <a
            class="nav-link"
            :href="`#${section.id}`"
            :aria-current="section.id === activeSectionId ? 'page' : undefined"
            @click="$emit('navigate')"
          >
            <span class="nav-icon" :class="`icon-${section.id}`" aria-hidden="true"></span>
            <span class="nav-label">{{ section.label }}</span>
          </a>
        </li>
      </ul>
    </nav>
  </aside>
</template>

<style scoped>
.sidebar {
  position: sticky;
  top: var(--topbar-height);
  grid-column: 1;
  grid-row: 2;
  align-self: start;
  min-height: calc(100vh - var(--topbar-height));
  min-height: calc(100dvh - var(--topbar-height));
  background: #171a16;
  border-right: 1px solid var(--line);
}

.icon-training {
  display: grid;
  place-items: center;
  border: 1.5px solid currentColor;
  border-radius: 50%;
}

.icon-training::before {
  content: '';
  grid-area: 1 / 1;
  width: 62%;
  height: 62%;
  border: 1.5px solid currentColor;
  border-radius: 50%;
}

.icon-training::after {
  content: '';
  grid-area: 1 / 1;
  width: 3px;
  height: 3px;
  border-radius: 50%;
  background: currentColor;
}

.navigation {
  padding: 21px 14px;
}

.navigation ul {
  display: grid;
  gap: 5px;
  padding: 0;
  margin: 0;
  list-style: none;
}

.nav-link {
  position: relative;
  display: flex;
  align-items: center;
  gap: 13px;
  min-height: 48px;
  padding: 9px 14px;
  border: 1px solid transparent;
  border-radius: 10px;
  color: var(--muted);
  font-size: 14px;
  font-weight: 600;
  line-height: 1.25;
  text-decoration: none;
  transition: background-color 160ms ease, border-color 160ms ease, color 160ms ease;
}

.nav-link[aria-current='page'] {
  border-color: #4c5c37;
  background: #262e1f;
  color: var(--accent);
}

.nav-link[aria-current='page']::after {
  position: absolute;
  inset-block: 12px;
  inset-inline-start: -1px;
  width: 3px;
  border-radius: 0 3px 3px 0;
  background: var(--accent);
  content: '';
}

@media (hover: hover) {
  .nav-link:hover {
    border-color: #51584b;
    background: #242821;
    color: var(--accent);
  }

  .nav-link[aria-current='page']:hover {
    border-color: #617c3c;
    background: #303b25;
  }
}

.nav-link:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: -3px;
}

.nav-icon {
  flex: 0 0 18px;
  width: 18px;
  height: 18px;
}

.icon-uebersicht {
  border: 1.5px solid currentColor;
  border-radius: 4px;
  background:
    linear-gradient(currentColor, currentColor) 50% 0 / 1.5px 100% no-repeat,
    linear-gradient(currentColor, currentColor) 0 50% / 100% 1.5px no-repeat;
}

.icon-spielen {
  display: grid;
  place-items: center;
  border: 1.5px solid currentColor;
  border-radius: 50%;
}

.icon-spielen::before {
  margin-inline-start: 2px;
  border-block: 4px solid transparent;
  border-inline-start: 6px solid currentColor;
  content: '';
}

.icon-statistiken {
  border-bottom: 1.5px solid currentColor;
  background:
    linear-gradient(currentColor, currentColor) 2px calc(100% - 2px) / 2px 6px no-repeat,
    linear-gradient(currentColor, currentColor) center calc(100% - 2px) / 2px 12px no-repeat,
    linear-gradient(currentColor, currentColor) calc(100% - 2px) calc(100% - 2px) / 2px 9px no-repeat;
}

@media (max-width: 600px) {
  .sidebar {
    position: fixed;
    inset: var(--topbar-height) auto 0 0;
    z-index: 20;
    width: min(280px, 85vw);
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
  }
}

@media (prefers-reduced-motion: reduce) {
  .nav-link {
    transition: none;
  }
}
</style>
