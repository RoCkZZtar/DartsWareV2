<script setup lang="ts">
import { ref, watch } from 'vue'
import { ApiError, loadTeamStatistics, saveTeamStatistics, type SpielerStatistik } from '../api'

const props = defineProps<{ teamId: number; token?: string }>()
const season = ref<Awaited<ReturnType<typeof loadTeamStatistics>>>()
const failed = ref(false)
const selected = ref<SpielerStatistik>()
const spiele = ref<number | ''>('')
const legs = ref<number | ''>('')
const saving = ref(false)
const message = ref('')
let request: AbortController

watch(() => [props.teamId, props.token] as const, async ([teamId, token], _, onCleanup) => {
  const controller = new AbortController()
  request = controller
  onCleanup(() => controller.abort())
  season.value = undefined
  selected.value = undefined
  saving.value = false
  message.value = ''
  failed.value = false
  try {
    const data = await loadTeamStatistics(teamId, controller.signal, token)
    if (!controller.signal.aborted) season.value = data
  } catch {
    if (!controller.signal.aborted) failed.value = true
  }
}, { immediate: true })

function edit(player: SpielerStatistik) {
  selected.value = player
  spiele.value = player.spiele ?? ''
  legs.value = player.legs ?? ''
  message.value = ''
}

async function save() {
  const player = selected.value
  const token = props.token
  const current = season.value
  const games = spiele.value
  const playedLegs = legs.value
  if (!token || !current || !player?.schluessel || games === '' || playedLegs === '' || saving.value) return
  const { signal } = request
  saving.value = true
  message.value = ''
  try {
    await saveTeamStatistics(props.teamId, {
      jahr: current.jahr, halbjahr: current.halbjahr, schluessel: player.schluessel, spiele: games, legs: playedLegs,
    }, token, signal)
    if (signal.aborted) return
    player.spiele = games
    player.legs = playedLegs
    selected.value = undefined
    message.value = 'Spielerstatistik gespeichert.'
  } catch (error) {
    if (signal.aborted) return
    message.value = error instanceof ApiError && error.status === 409
      ? 'Die Saison hat gewechselt. Bitte lade die Seite neu.'
      : 'Die Spielerstatistik konnte nicht gespeichert werden.'
  } finally {
    if (!signal.aborted) saving.value = false
  }
}
</script>

<template>
  <section class="player-statistics" aria-labelledby="team-player-heading">
    <header>
      <h2 id="team-player-heading">Spieler</h2>
      <p v-if="season">{{ season.halbjahr }}. Halbjahr {{ season.jahr }}</p>
    </header>
    <p v-if="failed" class="notice" role="alert">Die Spielerstatistik konnte nicht geladen werden.</p>
    <p v-else-if="!season" class="notice" role="status">Die Spielerstatistik wird geladen …</p>
    <p v-else-if="!season.spieler.length" class="notice">Für diese Mannschaft sind noch keine Spieler eingetragen.</p>
    <table v-else aria-labelledby="team-player-heading">
      <thead>
        <tr>
          <th scope="col">Name</th>
          <th scope="col">Spiele</th>
          <th scope="col">Legs</th>
          <th v-if="token" scope="col">Bearbeiten</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(player, index) in season.spieler" :key="index">
          <th scope="row">{{ player.name }}</th>
          <td>{{ player.spiele ?? '–' }}</td>
          <td>{{ player.legs ?? '–' }}</td>
          <td v-if="token">
            <button type="button" :aria-label="`Statistik für ${player.name} bearbeiten`"
              :disabled="saving" @click="edit(player)">Ändern</button>
          </td>
        </tr>
      </tbody>
    </table>
    <form v-if="selected" @submit.prevent="save">
      <strong>{{ selected.name }}</strong>
      <label>Spiele <input v-model.number="spiele" type="number" min="0" max="2147483647" required :disabled="saving"></label>
      <label>Legs <input v-model.number="legs" type="number" min="0" max="2147483647" required :disabled="saving"></label>
      <button type="submit" :disabled="saving">Speichern</button>
      <button type="button" :disabled="saving" @click="selected = undefined; message = ''">Abbrechen</button>
    </form>
    <p v-if="message" class="notice" role="status">{{ message }}</p>
  </section>
</template>

<style scoped>
.player-statistics { border: var(--edge); box-shadow: var(--shadow); background: var(--tile-surface); }
header, .notice, form { padding: 14px clamp(10px, 2vw, 28px); }
header { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 8px; background: var(--team-color); border-bottom: var(--edge); }
h2 { margin: 0; font: 900 clamp(22px, 3vw, 38px)/1 var(--display); text-transform: uppercase; letter-spacing: -.05em; }
header p { margin: 0; font: 700 .85rem var(--mono); }
table { width: 100%; border-collapse: collapse; }
thead { color: white; background: var(--ink); }
th, td { padding: 10px clamp(5px, 1.8vw, 24px); text-align: center; }
tr > :first-child { width: 100%; text-align: left; overflow-wrap: anywhere; }
tbody td { font: 700 .9rem var(--mono); }
tbody tr + tr { border-top: 2px solid var(--ink); }
tbody tr:nth-child(even) { background: var(--background); }
.notice { margin: 0; }
form { display: flex; flex-wrap: wrap; align-items: end; gap: 10px; border-top: var(--edge); }
form strong { flex-basis: 100%; }
label { display: grid; gap: 4px; }
input { width: 7rem; }
input, button { min-height: 36px; border: 2px solid var(--ink); color: inherit; background: var(--tile-surface); font: inherit; }
button { cursor: pointer; background: var(--team-color); }
button:disabled { cursor: default; }
</style>
