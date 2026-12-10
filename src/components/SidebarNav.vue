<script setup lang="ts">
import dartLogo from '../../assets/darticon.png'

defineProps<{
  sections: readonly { id: string; label: string }[]
  activeSectionId: string
}>()
</script>

<template>
  <aside class="sidebar">
    <a class="brand" href="#uebersicht" aria-label="Ruit Darts – Übersicht">
      <img class="brand-logo" :src="dartLogo" alt="" />
      <span class="brand-name">Ruit<span>Darts</span></span>
    </a>

    <nav class="navigation" aria-label="Hauptnavigation">
      <ul>
        <li v-for="section in sections" :key="section.id">
          <a
            class="nav-link"
            :href="`#${section.id}`"
            :aria-current="section.id === activeSectionId ? 'page' : undefined"
          >
            <span class="nav-icon" :class="`icon-${section.id}`" aria-hidden="true"></span>
            <span>{{ section.label }}</span>
          </a>
        </li>
      </ul>
    </nav>
  </aside>
</template>

<style scoped>
.sidebar {
  position: sticky;
  top: 0;
  align-self: start;
  min-height: 100vh;
  min-height: 100dvh;
  background: #fff;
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
  transition: background-color 160ms ease;
}

.brand-logo {
  display: block;
  width: 72px;
  height: auto;
  mix-blend-mode: multiply;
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
  .brand:hover {
    background: #f0f5ef;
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

@media (max-width: 600px) {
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
  .brand, .nav-link {
    transition: none;
  }
}
</style>
