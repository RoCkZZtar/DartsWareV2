<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import board from '../../assets/main/am-board.jpg'
import leagues from '../data/league-standings.json'
import { loadErfolge, type Erfolg, type Team } from '../api'
import TeamTrophy from './TeamTrophy.vue'
import TeamPlayerStatistics from './TeamPlayerStatistics.vue'
import LeagueStandings from './LeagueStandings.vue'
import messages from './TeamProfile.i18n.json'

const props = defineProps<{ team: { id: string; label: string; details: Team }; token?: string }>()
const { t } = useI18n({ useScope: 'local', messages })
const awards = ref<Erfolg[]>([])
const awardsState = ref<'loading' | 'ready' | 'error'>('loading')

watch(() => props.team.details.id, async (teamId, _, onCleanup) => {
  const controller = new AbortController()
  onCleanup(() => controller.abort())
  awards.value = []
  awardsState.value = 'loading'
  try {
    const rows = await loadErfolge(teamId, controller.signal)
    if (!controller.signal.aborted) {
      awards.value = rows
      awardsState.value = 'ready'
    }
  } catch {
    if (!controller.signal.aborted) awardsState.value = 'error'
  }
}, { immediate: true })
const address = computed(() => {
  const { strasse, hausnummer, plz, ort } = props.team.details
  return [[strasse, hausnummer], [plz, ort]].map(line => line.filter(Boolean).join(' ')).filter(Boolean)
})
const standing = computed(() => {
  const rows = leagues.find(item => item.team === props.team.label)?.standings ?? []
  const index = rows.findIndex(row => row.name === props.team.label)
  const row = rows[index]
  return row ? { rank: index + 1, games: row.games, points: row.points } : null
})

// Dieselben Ausschnitte wie in der Übersicht, bis eigene Teamfotos vorliegen.
const photos = [
  { src: board, view: 'board' },
  { src: board, view: 'bull' },
  { src: board, view: 'flight' },
]
const index = ref(0)
const photo = computed(() => photos[index.value]!)

function move(step: number) {
  index.value = (index.value + step + photos.length) % photos.length
}
</script>

<template>
  <article class="profile" :class="team.id">
    <div class="banner">
      <div class="identity">
        <div class="kicker">
          <span>{{ t('profile') }}</span>
          <small v-if="standing">{{ t('example') }}</small>
        </div>
        <h2>{{ team.label }}</h2>
        <p v-if="address.length">{{ address.join(', ') }}</p>
        <dl v-if="standing">
          <div v-for="(value, key) in standing" :key="key">
            <dt>{{ t(key) }}</dt>
            <dd>{{ value }}</dd>
          </div>
        </dl>
      </div>
      <section class="photos" :aria-label="t('gallery')"
        @keydown.left.prevent="move(-1)" @keydown.right.prevent="move(1)">
        <img :src="photo.src" :class="photo.view" :alt="t(photo.view)" />
        <div class="controls">
          <button type="button" :aria-label="t('previous')" @click="move(-1)">←</button>
          <span aria-live="polite" aria-atomic="true">{{ index + 1 }} / {{ photos.length }}</span>
          <button type="button" :aria-label="t('next')" @click="move(1)">→</button>
        </div>
      </section>
    </div>

    <TeamPlayerStatistics :team-id="team.details.id" :token="token" />

    <section class="cabinet" aria-labelledby="cabinet-title">
      <header>
        <h2 id="cabinet-title">{{ t('cabinet') }}</h2>
      </header>
      <p v-if="awardsState === 'loading'" class="cabinet-status" role="status">{{ t('awardsLoading') }}</p>
      <p v-else-if="awardsState === 'error'" class="cabinet-status" role="alert">{{ t('awardsError') }}</p>
      <p v-else-if="!awards.length" class="cabinet-status">{{ t('awardsEmpty') }}</p>
      <ul v-else>
        <li v-for="award in awards" :key="award.id">
          <div class="shelf">
            <TeamTrophy v-if="award.position === 1 || award.position === 2 || award.position === 3"
              :place="award.position" />
            <span v-else class="shelf-place" aria-hidden="true">{{ award.position }}.</span>
          </div>
          <div class="plaque">
            <strong>{{ award.titel }}</strong>
            <span>{{ t('place', { place: award.position }) }} · {{ t('season', award) }}</span>
            <span v-if="award.teamId === null">{{ t('clubAward') }}</span>
          </div>
        </li>
      </ul>
    </section>
    <LeagueStandings v-if="standing" :team="team.label" />
  </article>
</template>

<style scoped>
.profile {
  --team-color: var(--yellow);
  width: min(1200px, calc(100% - clamp(32px, 8vw, 136px)));
  margin: clamp(20px, 3vw, 40px) auto;
  display: grid;
  gap: clamp(24px, 3vw, 38px);
}

.dc-ruit { --team-color: var(--orange); }
.banner, .cabinet {
  border: var(--edge);
  box-shadow: var(--shadow);
  background: var(--tile-surface);
}

.banner {
  display: grid;
  grid-template-columns: 47% 53%;
}

.identity {
  container-type: inline-size;
  background: var(--team-color);
  padding: clamp(18px, 2.4vw, 34px);
  display: grid;
  align-content: space-between;
  gap: clamp(26px, 3.5vw, 48px);
}

.kicker, .cabinet header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.kicker span {
  padding: 6px 10px;
  background: var(--ink);
  color: white;
  font: bold 13px var(--mono);
  text-transform: uppercase;
  letter-spacing: .1em;
  transform: rotate(-2deg);
}

small { font: 600 12px var(--mono); }
h2 {
  margin: 0;
  font: 900 clamp(22px, 3vw, 38px)/1 var(--display);
  text-transform: uppercase;
  letter-spacing: -.05em;
}

.identity h2 {
  font-size: 9cqi;
  line-height: .96;
  letter-spacing: -.065em;
  overflow-wrap: anywhere;
}

.dc-ruit .identity h2 { font-size: 21cqi; }

dl {
  margin: 0;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  border-top: var(--edge);
  padding-top: 16px;
}

dl div { display: flex; flex-direction: column-reverse; gap: 4px; }
dl div + div { border-left: 2px solid; padding-left: 5cqi; }
dd { margin: 0; font: 900 clamp(24px, 8cqi, 42px)/1 var(--display); }
dt { font: bold clamp(12px, 3cqi, 15px) var(--mono); text-transform: uppercase; }
.photos {
  position: relative;
  overflow: hidden;
  isolation: isolate;
  border-left: var(--edge);
  background: var(--ink);
}

.photos img {
  position: absolute;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: 70% center;
  z-index: -1;
}

img.bull { object-position: left bottom; transform: scale(2.4); transform-origin: left bottom; }
img.flight { object-position: right top; transform: scale(1.7); transform-origin: right top; }
.controls {
  position: absolute;
  bottom: 16px;
  right: 16px;
  display: flex;
  align-items: center;
  border: var(--edge);
  background: var(--tile-surface);
  font: bold 15px var(--mono);
}

.controls span { padding: 0 14px; }
button {
  background: var(--team-color);
  color: var(--ink);
  border: 0;
  width: 46px;
  height: 44px;
  cursor: pointer;
  font: bold 26px/1 sans-serif;
}

button:first-child { border-right: var(--edge); }
button:last-child { border-left: var(--edge); }
button:hover { background: var(--ink); color: white; }
.cabinet header {
  background: var(--blue);
  padding: 16px clamp(14px, 2vw, 28px);
  border-bottom: var(--edge);
}

ul {
  list-style: none;
  padding: 0;
  margin: 0;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

li:not(:nth-child(3n + 1)) { border-left: 2px solid; }
li:nth-child(n + 4) { border-top: 2px solid; }

.shelf {
  display: grid;
  align-content: center;
  justify-items: center;
  padding: 16px 0 4px;
  background: linear-gradient(115deg, transparent 26%, #ffffff80 26% 32%, transparent 32% 35%, #ffffff80 35% 37%, transparent 37%), #e1e9ff;
  border-bottom: var(--edge);
}

.shelf svg { width: min(70%, 180px); }
.shelf-place { font: 900 clamp(24px, 4vw, 48px)/1 var(--display); padding: 8px; }
.cabinet-status { margin: 0; padding: 16px clamp(14px, 2vw, 28px); }
.plaque {
  display: grid;
  gap: 5px;
  padding: 16px 8px;
  text-align: center;
  overflow-wrap: anywhere;
}

.plaque strong { font: 900 clamp(16px, 1.8vw, 24px)/1.1 var(--display); letter-spacing: -.025em; }
.plaque span { font: bold 14px var(--mono); color: var(--muted); }
.profile .standings { width: 100%; margin: 0; min-width: 0; }
.profile :deep(.standings h2) { font-size: clamp(24px, 3vw, 38px); }

@media (max-width: 720px) {
  .banner, ul { grid-template-columns: minmax(0, 1fr); }
  .photos { border-left: 0; border-top: var(--edge); aspect-ratio: 2; }
  .controls { right: 10px; bottom: 10px; }
  li { display: grid; grid-template-columns: 32% minmax(0, 1fr); }
  li:not(:nth-child(3n + 1)) { border-left: 0; }
  li + li { border-top: 2px solid; }
  .shelf { padding: 8px 0; align-items: center; border: 0; border-right: 2px solid; }
  .shelf svg { width: min(88%, 115px); }
  .plaque { align-content: center; text-align: left; padding: 12px; }
}
</style>
