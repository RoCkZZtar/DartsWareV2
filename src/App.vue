<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import SidebarNav from './components/SidebarNav.vue'
import Topbar from './components/Topbar.vue'

const sections = [
  { id: 'uebersicht', label: 'Übersicht' },
  { id: 'spielen', label: 'Spielen' },
  { id: 'training', label: 'Training' },
  { id: 'statistiken', label: 'Statistiken' },
] as const

const fragment = ref(window.location.hash.slice(1))
const activeSection = computed(() => sections.find(({ id }) => id === fragment.value) ?? sections[0])
const sidebarExpanded = ref(false)

function syncFragment() {
  fragment.value = window.location.hash.slice(1)
}

onMounted(() => window.addEventListener('hashchange', syncFragment))
onUnmounted(() => window.removeEventListener('hashchange', syncFragment))
</script>

<template>
  <div class="layout" :class="{ 'sidebar-expanded': sidebarExpanded }">
    <Topbar
      :title="activeSection.id === 'uebersicht' ? '' : activeSection.label"
      :expanded="sidebarExpanded"
      @toggle="sidebarExpanded = !sidebarExpanded"
    />
    <SidebarNav
      :sections="sections"
      :active-section-id="activeSection.id"
      :expanded="sidebarExpanded"
    />

    <main class="workspace" :aria-label="activeSection.label"></main>
  </div>
</template>

<style>
:root {
  font-family: 'Segoe UI', system-ui, sans-serif;
  color: #202820;
  background: #fafbf9;
  font-synthesis: none;
  --accent: #286044;
  --line: #e8ede7;
}

*, *::before, *::after {
  box-sizing: border-box;
}

body {
  margin: 0;
}

.layout {
  display: grid;
  grid-template-columns: 76px minmax(0, 1fr);
  grid-template-rows: 86px 1fr;
  min-height: 100vh;
  min-height: 100dvh;
  transition: grid-template-columns 160ms ease;
}

.layout.sidebar-expanded {
  grid-template-columns: 252px minmax(0, 1fr);
}

@media (max-width: 600px) {
  .layout {
    grid-template-columns: 72px minmax(0, 1fr);
  }

  .layout.sidebar-expanded {
    grid-template-columns: min(220px, 62vw) minmax(0, 1fr);
  }
}

@media (prefers-reduced-motion: reduce) {
  .layout {
    transition: none;
  }
}
</style>
