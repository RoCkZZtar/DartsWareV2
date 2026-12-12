<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import messages from './App.i18n.json'
import SidebarNav from './components/SidebarNav.vue'
import Topbar from './components/Topbar.vue'
import PictureCarousel from './components/PictureCarousel.vue'

const { t } = useI18n({ useScope: 'local', messages })
const sections = computed(() => [
  { id: 'uebersicht', label: t('sections.uebersicht') },
  { id: 'spielen', label: t('sections.spielen') },
  { id: 'training', label: t('sections.training') },
  { id: 'statistiken', label: t('sections.statistiken') },
] as const)

const fragment = ref(window.location.hash.slice(1))
const activeSection = computed(() => sections.value.find(({ id }) => id === fragment.value) ?? sections.value[0])
const sidebarExpanded = ref(false)

function syncFragment() {
  fragment.value = window.location.hash.slice(1)
}

function closeSidebar() {
  sidebarExpanded.value = false
  document.getElementById('sidebar-toggle')?.focus()
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && sidebarExpanded.value) closeSidebar()
}

function onNavigate() {
  if (window.matchMedia('(max-width: 600px)').matches) closeSidebar()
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
  <div class="layout" :class="{ 'sidebar-expanded': sidebarExpanded }">
    <Topbar
      :title="activeSection.label"
      :overview="activeSection.id === 'uebersicht'"
      :expanded="sidebarExpanded"
      @toggle="sidebarExpanded = !sidebarExpanded"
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
      <PictureCarousel v-if="activeSection.id === 'uebersicht'" />
    </main>
  </div>
</template>

<style>
:root {
  color-scheme: dark;
  font-family: 'Barlow', 'Segoe UI', system-ui, sans-serif;
  color: #f3f4ee;
  background: #101210;
  --accent: #c1fa40;
  --line: #333732;
  --muted: #b1b5ab;
  --display: 'Barlow Condensed', 'Bahnschrift Condensed', Impact, 'Arial Narrow', sans-serif;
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
  transition: grid-template-columns 160ms ease;
}

.layout.sidebar-expanded {
  grid-template-columns: 252px minmax(0, 1fr);
}

.workspace {
  grid-column: 2;
  grid-row: 2;
  min-width: 0;
  background: radial-gradient(ellipse at 86% 0%, #20251b66, transparent 56%);
}

.sidebar-backdrop {
  display: none;
}

@media (max-width: 600px) {
  :root {
    --topbar-height: 64px;
  }

  .layout,
  .layout.sidebar-expanded {
    grid-template-columns: 0 minmax(0, 1fr);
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

@media (prefers-reduced-motion: reduce) {
  .layout {
    transition: none;
  }
}
</style>
