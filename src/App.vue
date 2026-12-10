<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'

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
    <aside class="sidebar">
      <a class="brand" href="#uebersicht" aria-label="Ruit Darts – Übersicht">
        <span class="brand-mark" aria-hidden="true"><span class="bullseye"></span></span>
        <span class="brand-name">Ruit<span>Darts</span></span>
      </a>

      <nav class="navigation" aria-label="Hauptnavigation">
        <ul>
          <li v-for="section in sections" :key="section.id">
            <a
              class="nav-link"
              :href="`#${section.id}`"
              :aria-current="section.id === activeSection.id ? 'page' : undefined"
            >
              <span class="nav-icon" :class="`icon-${section.id}`" aria-hidden="true"></span>
              <span>{{ section.label }}</span>
            </a>
          </li>
        </ul>
      </nav>
    </aside>

    <main class="workspace" :aria-label="activeSection.label">
      <header class="workspace-header">
        <h1>{{ activeSection.label }}</h1>
      </header>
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

.sidebar {
  position: sticky;
  top: 0;
  align-self: start;
  min-height: 100vh;
  min-height: 100dvh;
  background: #fff;
  border-inline-end: 1px solid var(--line);
}

.brand {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 86px;
  padding-inline: 25px;
  border-bottom: 1px solid var(--line);
  color: inherit;
  text-decoration: none;
}

.brand-mark {
  display: grid;
  flex: 0 0 39px;
  width: 39px;
  height: 39px;
  place-items: center;
  border-radius: 12px;
  background: #23523b;
  color: #f3fbf4;
  transition: background-color 160ms ease;
}

.bullseye, .icon-training {
  display: grid;
  place-items: center;
  border: 1.5px solid currentColor;
  border-radius: 50%;
}

.bullseye {
  width: 23px;
  height: 23px;
}

.bullseye::before, .icon-training::before {
  content: '';
  grid-area: 1 / 1;
  width: 62%;
  height: 62%;
  border: 1.5px solid currentColor;
  border-radius: 50%;
}

.bullseye::after, .icon-training::after {
  content: '';
  grid-area: 1 / 1;
  width: 3px;
  height: 3px;
  border-radius: 50%;
  background: currentColor;
}

.brand-name {
  font-size: 21px;
  font-weight: 750;
  letter-spacing: -0.055em;
}

.brand-name span {
  color: var(--accent);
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
  color: #505b52;
  font-size: 14px;
  font-weight: 600;
  line-height: 1.25;
  text-decoration: none;
  transition: background-color 160ms ease, border-color 160ms ease, color 160ms ease;
}

.nav-link[aria-current='page'] {
  border-color: #dceade;
  background: #eaf3eb;
  color: #214f37;
}

.nav-link[aria-current='page']::after {
  position: absolute;
  inset-block: 12px;
  inset-inline-start: -1px;
  width: 3px;
  border-radius: 0 3px 3px 0;
  background: #3a7953;
  content: '';
}

@media (hover: hover) {
  .brand:hover .brand-mark {
    background: #34704e;
  }

  .nav-link:hover {
    border-color: #e0ebe0;
    background: #f0f5ef;
    color: #214f37;
  }

  .nav-link[aria-current='page']:hover {
    border-color: #cfe2d2;
    background: #e2efe4;
  }
}

.brand:focus-visible, .nav-link:focus-visible {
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

.workspace-header {
  display: flex;
  align-items: center;
  min-height: 86px;
  padding: 16px clamp(20px, 4vw, 52px);
  border-bottom: 1px solid var(--line);
  background: #fff;
}

.workspace-header h1 {
  margin: 0;
  font-size: clamp(20px, 2.5vw, 27px);
  font-weight: 700;
  letter-spacing: -0.045em;
  overflow-wrap: anywhere;
}

@media (max-width: 600px) {
  .layout {
    grid-template-columns: 94px minmax(0, 1fr);
  }

  .brand {
    justify-content: center;
    padding-inline: 8px;
  }

  .brand-name {
    display: none;
  }

  .navigation {
    padding: 14px 6px;
  }

  .nav-link {
    flex-direction: column;
    justify-content: center;
    gap: 5px;
    min-height: 58px;
    padding: 6px 3px;
    font-size: 11px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .brand-mark, .nav-link {
    transition: none;
  }
}
</style>
