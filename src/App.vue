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

function syncFragment() {
  fragment.value = window.location.hash.slice(1)
}

onMounted(() => window.addEventListener('hashchange', syncFragment))
onUnmounted(() => window.removeEventListener('hashchange', syncFragment))
</script>

<template>
  <div class="layout">
    <SidebarNav :sections="sections" :active-section-id="activeSection.id" />

    <main class="workspace" :aria-label="activeSection.label">
      <Topbar :title="activeSection.label" />
    </main>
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
  grid-template-columns: 252px minmax(0, 1fr);
  min-height: 100vh;
  min-height: 100dvh;
}

@media (max-width: 600px) {
  .layout {
    grid-template-columns: 94px minmax(0, 1fr);
  }
}
</style>
