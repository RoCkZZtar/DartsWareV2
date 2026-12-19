<script setup lang="ts">
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import messages from './SidebarNav.i18n.json'

const { t } = useI18n({ useScope: 'local', messages })

const props = defineProps<{
  sections: readonly { id: string; label: string; href?: string; children?: readonly { id: string; label: string }[] }[]
  activeSectionId: string
  expanded: boolean
}>()
defineEmits<{ navigate: [id: string] }>()

const openSectionId = ref('')
watch(() => props.activeSectionId, (id) => {
  const parent = props.sections.find(section => section.children?.some(child => child.id === id))
  if (parent) openSectionId.value = parent.id
}, { immediate: true })
</script>

<template>
  <aside v-show="expanded" class="sidebar">
    <nav id="sidebar-navigation" class="navigation" :aria-label="t('navigation')">
      <ul>
        <li v-for="section in sections" :key="section.id">
          <button
            v-if="section.children?.length"
            class="nav-link submenu-toggle"
            type="button"
            :aria-expanded="openSectionId === section.id"
            :aria-controls="`submenu-${section.id}`"
            @click="openSectionId = openSectionId === section.id ? '' : section.id"
          >
            <span class="nav-icon" :class="`icon-${section.id}`" aria-hidden="true"></span>
            <span class="nav-label">{{ section.label }}</span>
            <span class="chevron" aria-hidden="true"></span>
          </button>
          <a
            v-else
            class="nav-link"
            :href="section.href ?? `/#${section.id}`"
            :aria-current="section.id === activeSectionId ? 'page' : undefined"
            @click="$emit('navigate', section.id)"
          >
            <span class="nav-icon" :class="`icon-${section.id}`" aria-hidden="true"></span>
            <span class="nav-label">{{ section.label }}</span>
          </a>
          <ul
            v-if="section.children?.length"
            v-show="openSectionId === section.id"
            :id="`submenu-${section.id}`"
            class="submenu"
          >
            <li v-for="child in section.children" :key="child.id">
              <a
                class="nav-link"
                :href="`/#${child.id}`"
                :aria-current="child.id === activeSectionId ? 'page' : undefined"
                @click="$emit('navigate', child.id)"
              >{{ child.label }}</a>
            </li>
          </ul>
        </li>
      </ul>
    </nav>
  </aside>
</template>

<style scoped>
.sidebar {
  position: fixed;
  inset: var(--topbar-height) auto 0 0;
  z-index: 20;
  width: 252px;
  border-right: 1px solid var(--line);
  overflow-y: auto;
  overscroll-behavior: contain;
  background: var(--background);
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
  color: var(--muted);
  font-size: 14px;
  font-weight: 600;
  line-height: 1.25;
  text-decoration: none;
  transition: background-color 160ms ease, border-color 160ms ease, color 160ms ease;
}

.nav-link[aria-current='page'] {
  border-color: var(--line);
  background: #f5e4d9;
  color: var(--accent);
}

.submenu-toggle {
  width: 100%;
  background: transparent;
  font-family: inherit;
  text-align: start;
  cursor: pointer;
}

.chevron {
  width: 7px;
  height: 7px;
  margin-inline-start: auto;
  border-right: 1.5px solid currentColor;
  border-bottom: 1.5px solid currentColor;
  transform: rotate(45deg);
}

.submenu-toggle[aria-expanded='true'] .chevron {
  transform: rotate(225deg);
}

.navigation .submenu {
  padding-inline-start: 31px;
  margin-top: 5px;
}

.nav-link[aria-current='page']::after {
  position: absolute;
  inset-block: 12px;
  inset-inline-start: -1px;
  width: 3px;
  background: var(--accent);
  content: '';
}

@media (hover: hover) {
  .nav-link:hover {
    border-color: var(--line);
    background: var(--tile-surface);
    color: var(--accent);
  }

  .nav-link[aria-current='page']:hover {
    border-color: var(--accent);
    background: #f5e4d9;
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
  background:
    linear-gradient(currentColor, currentColor) 50% 0 / 1.5px 100% no-repeat,
    linear-gradient(currentColor, currentColor) 0 50% / 100% 1.5px no-repeat;
}

.icon-teams {
  position: relative;
  background:
    radial-gradient(circle at 5px 5px, currentColor 3px, transparent 3.5px),
    radial-gradient(circle at 13px 5px, currentColor 3px, transparent 3.5px);
}

.icon-teams::before,
.icon-teams::after {
  position: absolute;
  bottom: 1px;
  width: 8px;
  height: 7px;
  border: 1.5px solid currentColor;
  border-radius: 5px 5px 0 0;
  content: '';
}

.icon-teams::after {
  right: 0;
}

.icon-ergebnisse {
  border-bottom: 1.5px solid currentColor;
  background:
    linear-gradient(currentColor, currentColor) 2px calc(100% - 2px) / 2px 6px no-repeat,
    linear-gradient(currentColor, currentColor) center calc(100% - 2px) / 2px 12px no-repeat,
    linear-gradient(currentColor, currentColor) calc(100% - 2px) calc(100% - 2px) / 2px 9px no-repeat;
}

.icon-admin {
  position: relative;
  border: 1.5px solid currentColor;
  border-radius: 3px 3px 8px 8px;
}

.icon-admin::after {
  position: absolute;
  inset: 4px;
  content: '';
  background:
    linear-gradient(currentColor, currentColor) center / 1.5px 100% no-repeat,
    linear-gradient(currentColor, currentColor) center / 100% 1.5px no-repeat;
}

@media (max-width: 600px) {
  .sidebar {
    width: min(280px, 85vw);
  }
}

@media (prefers-reduced-motion: reduce) {
  .nav-link {
    transition: none;
  }
}
</style>
