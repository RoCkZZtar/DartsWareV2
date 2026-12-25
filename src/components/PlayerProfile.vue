<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { loadPlayerProfile, type SpielerProfil } from '../api'
import TeamTrophy from './TeamTrophy.vue'

const props = defineProps<{ accessToken: string }>()
const profile = ref<SpielerProfil>()
const loading = ref(true)
const controller = new AbortController()
const dateFormat = new Intl.DateTimeFormat('de-DE', { timeZone: 'UTC' })

async function load() {
  loading.value = true
  try {
    profile.value = await loadPlayerProfile(props.accessToken, controller.signal)
  } catch {
    profile.value = undefined
  } finally {
    loading.value = false
  }
}

onMounted(load)
onUnmounted(() => controller.abort())
</script>

<template>
  <section class="player-profile" :aria-busy="loading">
    <p v-if="loading" role="status">Spielerprofil wird geladen …</p>
    <div v-else-if="!profile" role="alert">
      <p>Das Spielerprofil konnte nicht geladen werden.</p>
      <button type="button" @click="load">Erneut versuchen</button>
    </div>
    <template v-else>
      <header class="player-heading">
        <h2>{{ [profile.spieler.firstName, profile.spieler.lastName].filter(Boolean).join(' ') || profile.spieler.username }}</h2>
        <p v-if="profile.spieler.firstName || profile.spieler.lastName">{{ profile.spieler.username }}</p>
      </header>
      <p v-if="!profile.teams.length">Dir ist noch keine Mannschaft zugeordnet.</p>
      <article v-for="{ team, scoring, erfolge } in profile.teams" :key="team.id">
        <h3>{{ team.name }}</h3>
        <h4 :id="`scoring-${team.id}`">Team-Scoring</h4>
        <div v-if="scoring.length" class="score-scroll" tabindex="0" role="region" :aria-labelledby="`scoring-${team.id}`">
          <table :aria-labelledby="`scoring-${team.id}`">
            <thead>
              <tr><th scope="col">Saison</th><th scope="col">Datum</th><th scope="col">Gegner</th>
                <th scope="col">Spiele</th><th scope="col">Sätze</th></tr>
            </thead>
            <tbody>
              <tr v-for="match in scoring" :key="match.id">
                <td>{{ match.jahr }} · H{{ match.halbjahr }}</td>
                <td><time v-if="match.datum" :datetime="match.datum">{{ dateFormat.format(new Date(match.datum)) }}</time><span v-else>–</span></td>
                <th scope="row">{{ match.gegner }}</th>
                <td>{{ match.spiele }}:{{ match.gegnerSpiele }}</td>
                <td>{{ match.saetze != null && match.gegnerSaetze != null ? `${match.saetze}:${match.gegnerSaetze}` : '–' }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p v-else>Für diese Mannschaft sind noch keine Ergebnisse eingetragen.</p>
        <h4>Trophäen</h4>
        <ul v-if="erfolge.length" class="trophies">
          <li v-for="award in erfolge" :key="award.id">
            <TeamTrophy v-if="award.position === 1 || award.position === 2 || award.position === 3" :place="award.position" />
            <div>
              <strong>{{ award.titel }}</strong>
              <span>{{ award.position }}. Platz · {{ award.jahr }} · {{ award.halbjahr }}. Halbjahr</span>
            </div>
          </li>
        </ul>
        <p v-else>Für diese Mannschaft sind noch keine Trophäen eingetragen.</p>
      </article>
    </template>
  </section>
</template>

<style scoped>
.player-profile { width: min(940px, 92%); margin: clamp(24px, 5vw, 64px) auto; overflow-wrap: anywhere; }
.player-heading, article { background: var(--tile-surface); border: var(--edge); padding: clamp(16px, 4vw, 32px); }
.player-heading { background: var(--blue); box-shadow: var(--shadow); }
.player-heading p { margin: 4px 0 0; color: var(--muted); }
article { margin-block: 28px; }
h2, h3, h4 { font-family: var(--display); margin: 0; }
h2 { font-size: clamp(1.5rem, 5vw, 2.5rem); }
h4 { margin-block: 22px 10px; }
.score-scroll { overflow-x: auto; }
table { border-collapse: collapse; width: 100%; text-align: left; }
th, td { padding: 10px 12px; border-bottom: 1px solid var(--line); }
thead { background: var(--yellow); }
td { white-space: nowrap; font-variant-numeric: tabular-nums; }
.trophies { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr)); gap: 12px; padding: 0; }
.trophies li { display: flex; align-items: center; gap: 12px; border: 1px solid var(--line); padding: 12px; }
.trophies svg { width: 54px; flex: none; }
.trophies span { display: block; color: var(--muted); font-size: .9rem; }
button { font: inherit; background: var(--accent); color: white; border: 1px solid var(--line); padding: 10px 14px; cursor: pointer; }
:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
</style>
