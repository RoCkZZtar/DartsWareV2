<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { getSchedule, loadStaffeln, loadTeams, saveScore, type Match, type Staffel, type Team } from '../api'

const props = defineProps<{ token?: string }>()
const controller = new AbortController()
const { signal } = controller
onUnmounted(() => controller.abort())
const teams = ref(new Map<number, Team>())
const groups = ref<{ staffel: Staffel; matches: Match[]; locals: Team[] }[]>([])
const loading = ref(true)
const failed = ref(false)
const editing = ref(false)
const saving = ref(false)
const message = ref('')
const selected = ref<Match>()
const spiele = ref('')
const saetze = ref('')

async function load() {
  loading.value = true
  failed.value = false
  try {
    const [allTeams, staffeln] = await Promise.all([loadTeams(signal), loadStaffeln(signal)])
    teams.value = new Map(allTeams.map(team => [team.id, team]))
    const relevant = staffeln.filter(s => s.teamIds.some(id => teams.value.get(id)?.heimmannschaft))
    groups.value = await Promise.all(relevant.map(async staffel => ({
      staffel,
      locals: allTeams.filter(team => team.heimmannschaft && staffel.teamIds.includes(team.id)),
      matches: (await getSchedule(staffel.id, signal)).filter(match =>
        teams.value.get(match.heimTeamId)?.heimmannschaft || teams.value.get(match.auswaertsTeamId)?.heimmannschaft),
    })))
  } catch {
    failed.value = true
  } finally {
    loading.value = false
  }
}
onMounted(load)

function totals(team: Team, matches: Match[]) {
  let games = 0, points = 0, won = 0, lost = 0
  let setsWon = 0, setsLost = 0, scoredSets = 0
  for (const match of matches) {
    const score = match.ergebnis
    const atHome = match.heimTeamId === team.id
    if (!score || (!atHome && match.auswaertsTeamId !== team.id)) continue
    const own = atHome ? score.heimLegs : score.auswaertsLegs
    const opponent = atHome ? score.auswaertsLegs : score.heimLegs
    if (score.heimSaetze != null && score.auswaertsSaetze != null) {
      setsWon += atHome ? score.heimSaetze : score.auswaertsSaetze
      setsLost += atHome ? score.auswaertsSaetze : score.heimSaetze
      scoredSets++
    }
    games++
    points += own > opponent ? 3 : own === opponent ? 1 : 0
    won += own
    lost += opponent
  }
  return { team, games, points, won, lost, sets: scoredSets === games ? `${setsWon}:${setsLost}` : '–' }
}
const tables = computed(() => groups.value.map(group => ({
  ...group,
  rows: group.locals.map(team => totals(team, group.matches)).sort((a,b) =>
    b.points - a.points || (b.won - b.lost) - (a.won - a.lost) || a.team.name.localeCompare(b.team.name, 'de')),
})))

function select(match: Match) {
  selected.value = match
  const score = match.ergebnis
  spiele.value = score ? `${score.heimLegs}:${score.auswaertsLegs}` : ''
  saetze.value = score?.heimSaetze != null && score.auswaertsSaetze != null ? `${score.heimSaetze}:${score.auswaertsSaetze}` : ''
  message.value = ''
}

async function save() {
  const match = selected.value
  if (!props.token || !match || saving.value) return
  const [heimLegs, auswaertsLegs] = spiele.value.split(':').map(Number)
  const [heimSaetze, auswaertsSaetze] = saetze.value.split(':').map(Number)
  if (heimLegs === undefined || auswaertsLegs === undefined || heimSaetze === undefined || auswaertsSaetze === undefined ||
      [heimLegs, auswaertsLegs, heimSaetze, auswaertsSaetze].some(n => !Number.isInteger(n) || n < 0 || n > 2147483647)) {
    message.value = 'Bitte zwei gültige Spielstände im Format Heim:Gast eingeben.'
    return
  }
  saving.value = true
  try {
    const saved = await saveScore(match.id, { heimLegs, auswaertsLegs, heimSaetze, auswaertsSaetze }, props.token, signal)
    match.ergebnis = saved.ergebnis
    selected.value = undefined
    message.value = 'Ergebnis gespeichert.'
  } catch {
    message.value = 'Speichern fehlgeschlagen. Bitte erneut versuchen.'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <section class="results">
    <p v-if="loading" role="status">Ergebnisse werden geladen …</p>
    <p v-else-if="failed" role="alert">Ergebnisse konnten nicht geladen werden. <button @click="load">Erneut versuchen</button></p>
    <p v-else-if="!tables.length">Es sind keine Staffeln mit Heimmannschaften vorhanden.</p>
    <template v-else>
      <button v-if="token" :disabled="saving" :aria-pressed="editing" @click="editing = !editing; selected = undefined; message = ''">
        {{ editing ? 'Bearbeitung beenden' : 'Bearbeiten' }}
      </button>
      <p v-if="message" role="status">{{ message }}</p>
      <section v-for="{ staffel, rows, matches } in tables" :key="staffel.id">
        <table>
          <caption>Liga {{ staffel.ligaKuerzel }} · {{ staffel.bezeichnung }} · {{ staffel.halbjahr }}. Halbjahr {{ staffel.jahr }}</caption>
          <thead><tr><th>Mannschaft</th><th>Partien</th><th>Punkte</th><th>Spiele</th><th>Sätze</th></tr></thead>
          <tbody><tr v-for="row in rows" :key="row.team.id">
            <th scope="row">{{ row.team.name }}</th><td>{{ row.games }}</td><td>{{ row.points }}</td><td>{{ row.won }}:{{ row.lost }}</td><td>{{ row.sets }}</td>
          </tr></tbody>
        </table>
        <h2>Partien</h2>
        <p v-if="!matches.length">Der Spielplan steht noch aus.</p>
        <ul><li v-for="match in matches" :key="match.id">
          <span>{{ teams.get(match.heimTeamId)?.name }} – {{ teams.get(match.auswaertsTeamId)?.name }}</span>
          <strong v-if="match.ergebnis">Spiele {{ match.ergebnis.heimLegs }}:{{ match.ergebnis.auswaertsLegs }}
            · Sätze {{ match.ergebnis.heimSaetze == null ? '–' : match.ergebnis.heimSaetze + ':' + match.ergebnis.auswaertsSaetze }}</strong>
          <strong v-else>Offen</strong>
          <button v-if="editing && selected?.id !== match.id" :disabled="saving" @click="select(match)">Ergebnis ändern</button>
          <form v-if="editing && selected?.id === match.id" @submit.prevent="save">
            <p class="score-help" id="score-help">Reihenfolge: {{ teams.get(match.heimTeamId)?.name }} : {{ teams.get(match.auswaertsTeamId)?.name }}</p>
            <label>Spiele <input v-model.trim="spiele" required pattern="[0-9]+:[0-9]+" placeholder="9:7" aria-describedby="score-help" :disabled="saving"></label>
            <label>Sätze <input v-model.trim="saetze" required pattern="[0-9]+:[0-9]+" placeholder="19:20" aria-describedby="score-help" :disabled="saving"></label>
            <button :disabled="saving">Speichern</button>
            <button type="button" :disabled="saving" @click="selected = undefined">Abbrechen</button>
          </form>
        </li></ul>
      </section>
    </template>
  </section>
</template>

<style scoped>
.results { width: min(940px, 94%); margin: 2rem auto; overflow-wrap: anywhere; }
table { width: 100%; margin-top: 1.5rem; border-collapse: collapse; background: var(--tile-surface); }
caption { padding: 1rem; text-align: left; background: var(--ink); color: white; font-weight: bold; }
td, th { text-align: left; padding: .6rem; border-bottom: 1px solid var(--line); }
ul { padding: 0; list-style: none; }
li, form { display: flex; flex-wrap: wrap; align-items: center; gap: .75rem; }
li { padding: .75rem 0; border-top: 1px solid var(--line); }
form { width: 100%; }
button, input { font: inherit; padding: .5rem; }
button { cursor: pointer; }
input { width: 6rem; }
.score-help { flex-basis: 100%; margin: 0; }
@media (max-width: 440px) { td, th { padding: .3rem; } }
</style>
