<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import messages from './App.i18n.json'
import SidebarNav from './components/SidebarNav.vue'
import Topbar from './components/Topbar.vue'
import PictureCarousel from './components/PictureCarousel.vue'
import LeagueStandings from './components/LeagueStandings.vue'
import ScheduleCreator from './components/ScheduleCreator.vue'
import type { Session } from './api'

const { t } = useI18n({ useScope: 'local', messages })
const themeKey = 'dartsruit-design'
const theme = ref('neo')
try {
  if (localStorage.getItem(themeKey) === 'editorial') theme.value = 'editorial'
} catch { /* The design can still be selected for this page. */ }

function selectTheme() {
  try {
    localStorage.setItem(themeKey, theme.value)
  } catch { /* Storage is optional for the preview. */ }
}
const session = ref<Session | null>(null)
const role = computed(() => session.value?.role)
const teams = computed(() => [
  { id: 'zumwohltaeter-23', label: t('sections.zumwohltaeter23') },
  { id: 'dc-ruit', label: t('sections.dcRuit') },
])
const sections = computed(() => [
  { id: 'uebersicht', label: t('sections.uebersicht'), href: '/', children: [] },
  { id: 'teams', label: t('sections.teams'), children: teams.value },
  { id: 'ergebnisse', label: t('sections.ergebnisse'), href: '/ergebnisse', children: [] },
  ...(role.value === 'ADMIN' || role.value === 'HAUPTADMIN' ? [
    { id: 'admin', label: t('sections.admin'), href: '/#admin', children: role.value === 'HAUPTADMIN' ? [
      { id: 'liga-erstellen', label: t('sections.ligaErstellen') },
    ] : [] },
  ] : []),
])

function currentSectionId() {
  return window.location.pathname.replace(/\/$/, '') === '/ergebnisse'
    ? 'ergebnisse'
    : window.location.hash.slice(1)
}

const fragment = ref(currentSectionId())
const activeSection = computed(() => sections.value
  .flatMap(section => [section, ...section.children])
  .find(({ id }) => id === fragment.value) ?? sections.value[0]!)
const sidebarExpanded = ref(false)

function syncFragment() {
  fragment.value = currentSectionId()
}

function closeSidebar() {
  sidebarExpanded.value = false
  document.getElementById('sidebar-toggle')?.focus()
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && sidebarExpanded.value) closeSidebar()
}

function onNavigate(id: string) {
  if (id === 'liga-erstellen' || window.matchMedia('(max-width: 600px)').matches) closeSidebar()
}

onMounted(() => {
  window.addEventListener('hashchange', syncFragment)
  window.addEventListener('keydown', onKeydown)
})
onUnmounted(() => {
  window.removeEventListener('hashchange', syncFragment)
  window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <div class="layout" :class="{ neo: theme === 'neo' }">
    <Topbar
      :title="activeSection.label"
      :overview="activeSection.id === 'uebersicht'"
      :expanded="sidebarExpanded"
      @toggle="sidebarExpanded = !sidebarExpanded"
      @session-change="session = $event"
    />
    <SidebarNav
      :sections="sections"
      :active-section-id="activeSection.id"
      :expanded="sidebarExpanded"
      @navigate="onNavigate"
    >
      <label class="theme-choice">
        {{ t('design') }}
        <select v-model="theme" @change="selectTheme">
          <option value="neo">Neo-Brutalismus</option>
          <option value="editorial">Sports Editorial</option>
        </select>
      </label>
    </SidebarNav>
    <button
      v-if="sidebarExpanded"
      class="sidebar-backdrop"
      type="button"
      :aria-label="t('closeMenu')"
      @click="closeSidebar"
    ></button>

    <main class="workspace" :aria-label="activeSection.label">
      <PictureCarousel :teams="teams" v-if="activeSection.id === 'uebersicht'" />
      <LeagueStandings v-else-if="activeSection.id === 'ergebnisse'" />
      <LeagueStandings v-else-if="teams.some(team => team.id === activeSection.id)" :team="activeSection.label" />
      <ScheduleCreator
        v-else-if="activeSection.id === 'liga-erstellen' && session?.role === 'HAUPTADMIN'"
        :access-token="session.accessToken"
      />
    </main>
  </div>
</template>

<style>
:root {
  color-scheme: light;
  font-family: 'Inter', 'Segoe UI', system-ui, sans-serif;
  color: #201f1b;
  background: var(--background);
  --background: #f8f6ef;
  --tile-radius: 0px;
  --tile-surface: #efede4;
  --accent: #9f3025;
  --line: #cbc7b9;
  --muted: #605e54;
  --display: Georgia, 'Times New Roman', serif;
  --mono: 'IBM Plex Mono', Consolas, monospace;
  --topbar-height: 70px;
}

*, *::before, *::after {
  box-sizing: border-box;
}

body {
  margin: 0;
}

.layout {
  display: grid;
  grid-template-columns: 0 minmax(0, 1fr);
  grid-template-rows: var(--topbar-height) 1fr;
  min-height: 100vh;
  min-height: 100dvh;
}

.workspace {
  grid-column: 2;
  grid-row: 2;
  min-width: 0;
  background: var(--background);
}

.sidebar-backdrop {
  display: none;
}

@media (max-width: 600px) {
  :root {
    --topbar-height: 64px;
  }

  .sidebar-backdrop {
    display: block;
    position: fixed;
    inset: var(--topbar-height) 0 0;
    z-index: 10;
    padding: 0;
    border: 0;
    background: rgb(0 0 0 / 65%);
  }
}

</style>

