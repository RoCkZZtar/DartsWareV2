<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import messages from './App.i18n.json'
import SidebarNav from './components/SidebarNav.vue'
import Topbar from './components/Topbar.vue'
import PictureCarousel from './components/PictureCarousel.vue'
import MatchResults from './components/MatchResults.vue'
import TeamProfile from './components/TeamProfile.vue'
import PlayerProfile from './components/PlayerProfile.vue'
import TeamAdmin from './components/TeamAdmin.vue'
import UserRoleAdmin from './components/UserRoleAdmin.vue'
import TeamPagination from './components/TeamPagination.vue'
import { useTeamPages } from './teamPages'
import ScheduleCreator from './components/ScheduleCreator.vue'
import { loadHomeTeams, type Session, type Team } from './api'

const { t } = useI18n({ useScope: 'local', messages })
const session = ref<Session | null>(null)
const role = computed(() => session.value?.role)
const isAdmin = computed(() => role.value === 'ADMIN' || role.value === 'HAUPTADMIN')
const homeTeams = ref<Team[]>([])
const loadState = ref<'loading' | 'ready' | 'error'>('loading')
let request: AbortController | undefined

async function refreshHomeTeams() {
  request?.abort()
  const controller = new AbortController()
  request = controller
  loadState.value = 'loading'
  try {
    const rows = await loadHomeTeams(controller.signal)
    if (!controller.signal.aborted) {
      homeTeams.value = rows.filter(team => team.heimmannschaft)
      loadState.value = 'ready'
    }
  } catch {
    if (!controller.signal.aborted) loadState.value = 'error'
  }
}

const teams = computed(() => homeTeams.value.map(team => ({
  id: team.name === 'DC Ruit' ? 'dc-ruit' : team.name === 'ZumWohltäter 23' ? 'zumwohltaeter-23' : `team-${team.id}`,
  label: team.name,
  details: team,
})))
const {
  search: teamSearch, page: teamPage, pageCount: teamPageCount, visibleTeams,
} = useTeamPages(() => teams.value, team => team.label)

const sections = computed(() => [
  { id: 'uebersicht', label: t('sections.uebersicht'), href: '/', children: [] },
  { id: 'teams', label: t('sections.teams'), children: [
    { id: 'teams', label: t('teamDirectory') }, ...teams.value,
  ] },
  { id: 'ergebnisse', label: t('sections.ergebnisse'), href: '/ergebnisse', children: [] },
  ...(session.value ? [{ id: 'spielerprofil', label: t('sections.playerProfile'), href: '/#spielerprofil', children: [] }] : []),
  ...(isAdmin.value ? [
    { id: 'admin', label: t('sections.admin'), children: [
      { id: 'admin-teams', label: t('sections.teams') },
      { id: 'admin-nutzerrechte', label: t('sections.userRoles') },
      ...(role.value === 'HAUPTADMIN' ? [
        { id: 'liga-erstellen', label: t('sections.ligaErstellen') },
      ] : []),
    ] },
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
const activeTeam = computed(() => teams.value.find(team => team.id === activeSection.value.id))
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
  if (id.startsWith('admin-') || id === 'liga-erstellen' || window.matchMedia('(max-width: 600px)').matches) closeSidebar()
}

onMounted(() => {
  void refreshHomeTeams()
  window.addEventListener('hashchange', syncFragment)
  window.addEventListener('keydown', onKeydown)
})
onUnmounted(() => {
  request?.abort()
  window.removeEventListener('hashchange', syncFragment)
  window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <div class="layout neo">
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
    />
    <button
      v-if="sidebarExpanded"
      class="sidebar-backdrop"
      type="button"
      :aria-label="t('closeMenu')"
      @click="closeSidebar"
    ></button>

    <main class="workspace" :aria-label="activeSection.label">
      <PictureCarousel :teams="teams" v-if="activeSection.id === 'uebersicht'" />
      <MatchResults v-else-if="activeSection.id === 'ergebnisse'"
        :key="session?.accessToken" :token="role === 'ADMIN' || role === 'HAUPTADMIN' ? session?.accessToken : undefined" />
      <TeamProfile v-else-if="activeTeam" :key="activeTeam.id" :team="activeTeam"
        :token="role === 'ADMIN' || role === 'HAUPTADMIN' ? session?.accessToken : undefined" />
      <PlayerProfile v-else-if="activeSection.id === 'spielerprofil' && session"
        :key="session.accessToken" :access-token="session.accessToken" />
      <section v-else-if="activeSection.id === 'teams'" class="team-index team-directory" aria-labelledby="team-directory-title">
        <header class="page-banner">
          <h2 id="team-directory-title">{{ t('teamDirectory') }}</h2>
        </header>
        <p v-if="loadState === 'error'" class="team-message" role="alert">{{ t('loadError') }}
          <button type="button" class="page-action" @click="refreshHomeTeams">{{ t('retry') }}</button>
        </p>
        <p v-else-if="loadState === 'loading'" class="team-message" role="status">{{ t('loading') }}</p>
        <template v-else>
          <label class="team-search">{{ t('teamSearch') }}
            <input v-model="teamSearch" type="search" />
          </label>
          <p v-if="!teams.length" class="team-message">{{ t('noTeams') }}</p>
          <p v-else-if="!visibleTeams.length" class="team-message" role="status">{{ t('noSearchResults') }}</p>
          <ul v-else class="team-list">
            <li v-for="team in visibleTeams" :key="team.id">
              <a class="team-card" :href="'/#' + team.id"><strong>{{ team.label }}</strong></a>
            </li>
          </ul>
          <TeamPagination :page="teamPage" :count="teamPageCount" @change="teamPage = $event" />
        </template>
      </section>
      <TeamAdmin
        v-else-if="(activeSection.id === 'admin-teams' || activeSection.id === 'admin') && session"
        :key="session.username"
        @home-teams-changed="refreshHomeTeams"
        :access-token="session.accessToken"
      />
      <UserRoleAdmin
        v-else-if="activeSection.id === 'admin-nutzerrechte' && session && isAdmin"
        :key="session.accessToken"
        :access-token="session.accessToken"
        :can-assign-admin="session.role === 'HAUPTADMIN'"
      />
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
  --background: #fff9e9;
  --tile-surface: #fffdf6;
  --ink: #181711;
  --line: var(--ink);
  --muted: #48463e;
  --accent: #263fab;
  --yellow: #ffda36;
  --blue: #afc4ff;
  --orange: #ff885b;
  --display: 'Arial Black', 'Segoe UI', sans-serif;
  --edge: 3px solid var(--ink);
  --shadow: 5px 5px 0 var(--ink);
  color: var(--ink);
  background: var(--background);
  --tile-radius: 0px;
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

