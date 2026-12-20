<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { getSchedule, loadStaffeln, loadTeams, saveScore, type Match, type Staffel, type Team } from '../api'

const props = defineProps<{ token?: string }>()
const controller = new AbortController()
const { signal } = controller
onUnmounted(() => controller.abort())
const teams = ref(new Map<number, Team>())
const groups = ref<{ staffel: Staffel; matches: Match[]; members: Team[] }[]>([])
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
      members: allTeams.filter(team => staffel.teamIds.includes(team.id)),
      matches: await getSchedule(staffel.id, signal),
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
  return { team, games, points, won, lost, sets: scoredSets || !games ? `${setsWon}:${setsLost}` : '–',
    partialSets: scoredSets > 0 && scoredSets < games ? `${scoredSets} von ${games} Partien` : '' }
}
const tables = computed(() => groups.value.map(group => ({
  ...group,
  rows: group.members.map(team => totals(team, group.matches)).sort((a,b) =>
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
    const score = saved.ergebnis
    if (saved.id !== match.id || score?.heimSaetze !== heimSaetze || score.auswaertsSaetze !== auswaertsSaetze ||
        score.heimLegs !== heimLegs || score.auswaertsLegs !== auswaertsLegs) {
      message.value = 'Das Backend hat den eingegebenen Spiel- und Satzstand nicht bestätigt. Bitte die Backend-Version prüfen.'
      return
    }
    match.ergebnis = score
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
    <p v-if="loading" class="notice" role="status">Ergebnisse werden geladen …</p>
    <div v-else-if="failed" class="notice">
      <p role="alert">Ergebnisse konnten nicht geladen werden.</p>
      <button type="button" @click="load">Erneut versuchen</button>
    </div>
    <p v-else-if="!tables.length" class="notice">Es sind keine Staffeln mit Heimmannschaften vorhanden.</p>
    <template v-else>
      <div v-if="token" class="results-actions">
        <button type="button" :disabled="saving" :aria-pressed="editing" @click="editing = !editing; selected = undefined; message = ''">
          {{ editing ? 'Bearbeitung beenden' : 'Bearbeiten' }}
        </button>
        <p v-if="message && !selected" role="status">{{ message }}</p>
      </div>
      <section v-for="{ staffel, rows, matches } in tables" :key="staffel.id" class="staffel"
        :aria-labelledby="`staffel-${staffel.id}`">
        <header class="staffel-heading">
          <div>
            <p class="league-label">Liga {{ staffel.ligaKuerzel }}</p>
            <h2 :id="`staffel-${staffel.id}`">{{ staffel.bezeichnung }}</h2>
          </div>
          <p class="season">{{ staffel.halbjahr }}. Halbjahr {{ staffel.jahr }}</p>
        </header>
        <div class="staffel-content">
          <div class="panel table-panel">
            <h3 :id="`tabelle-${staffel.id}`" class="panel-heading">Tabelle</h3>
            <div class="table-scroll">
              <table :aria-labelledby="`tabelle-${staffel.id} staffel-${staffel.id}`">
                <thead>
                  <tr>
                    <th scope="col">Mannschaft</th>
                    <th scope="col">Partien</th>
                    <th scope="col">Punkte</th>
                    <th scope="col">Spiele</th>
                    <th scope="col">Sätze</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="row in rows" :key="row.team.id">
                    <th scope="row">{{ row.team.name }}</th>
                    <td>{{ row.games }}</td>
                    <td class="points"><strong>{{ row.points }}</strong></td>
                    <td>{{ row.won }}:{{ row.lost }}</td>
                    <td>{{ row.sets }}<small v-if="row.partialSets" class="set-count">{{ row.partialSets }}</small></td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
          <div class="panel matches-panel">
            <h3 class="panel-heading">Partien</h3>
            <p v-if="!matches.length" class="schedule-empty">Der Spielplan steht noch aus.</p>
            <ul v-else class="matches">
              <li v-for="match in matches" :key="match.id">
                <p class="matchup">
                  <span>{{ teams.get(match.heimTeamId)?.name }}</span>
                  <span class="match-separator">–</span>
                  <span>{{ teams.get(match.auswaertsTeamId)?.name }}</span>
                </p>
                <dl v-if="match.ergebnis" class="match-score">
                  <div>
                    <dt>Spiele</dt>
                    <dd>{{ match.ergebnis.heimLegs }}:{{ match.ergebnis.auswaertsLegs }}</dd>
                  </div>
                  <div>
                    <dt>Sätze</dt>
                    <dd>{{ match.ergebnis.heimSaetze == null ? '–' : match.ergebnis.heimSaetze + ':' + match.ergebnis.auswaertsSaetze }}</dd>
                  </div>
                </dl>
                <span v-else class="match-open">Offen</span>
                <button v-if="editing && selected?.id !== match.id" type="button" :disabled="saving" @click="select(match)">
                  Ergebnis ändern
                </button>
                <form v-if="editing && selected?.id === match.id" @submit.prevent="save">
                  <p id="score-help" class="score-help">Reihenfolge: {{ teams.get(match.heimTeamId)?.name }} : {{ teams.get(match.auswaertsTeamId)?.name }}</p>
                  <label>Spiele <input v-model.trim="spiele" required pattern="[0-9]+:[0-9]+" placeholder="9:7" aria-describedby="score-help" :disabled="saving"></label>
                  <label>Sätze <input v-model.trim="saetze" required pattern="[0-9]+:[0-9]+" placeholder="19:20" aria-describedby="score-help" :disabled="saving"></label>
                  <div class="form-actions">
                    <button type="submit" :disabled="saving">Speichern</button>
                    <button type="button" :disabled="saving" @click="selected = undefined; message = ''">Abbrechen</button>
                  </div>
                  <p v-if="message" class="score-help" role="status">{{ message }}</p>
                </form>
              </li>
            </ul>
          </div>
        </div>
      </section>
    </template>
  </section>
</template>

<style scoped>
.results {
  display: grid;
  gap: clamp(24px, 4vw, 48px);
  width: min(1200px, calc(100% - clamp(24px, 7vw, 112px)));
  margin: clamp(20px, 4vw, 48px) auto;
  overflow-wrap: anywhere;
}

.staffel { min-width: 0; }
.staffel-heading, .panel, .notice {
  border: var(--edge);
  box-shadow: var(--shadow);
  background: var(--tile-surface);
}
.staffel-heading {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px 24px;
  padding: clamp(14px, 2.5vw, 28px);
  background: var(--yellow);
}
.league-label, .season {
  width: fit-content;
  margin: 0;
  padding: 5px 8px;
  font: 700 .8rem/1.3 var(--mono);
}
.league-label { background: var(--ink); color: white; text-transform: uppercase; }
.season { border: 2px solid var(--ink); background: var(--tile-surface); }
.staffel-heading h2 {
  margin: 8px 0 0;
  font: 900 clamp(1.7rem, 4vw, 3.25rem)/1.02 var(--display);
  letter-spacing: -.04em;
  text-transform: uppercase;
}
.staffel-content {
  display: grid;
  grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
  align-items: start;
  gap: clamp(16px, 2.5vw, 32px);
  margin-top: clamp(16px, 2.5vw, 32px);
}
.panel-heading {
  margin: 0;
  padding: 11px clamp(10px, 2vw, 20px);
  border-bottom: var(--edge);
  font: 900 clamp(1.05rem, 2vw, 1.4rem)/1.1 var(--display);
  text-transform: uppercase;
}
.table-panel .panel-heading { background: var(--blue); }
.matches-panel .panel-heading { background: var(--orange); }
.table-scroll { overflow-x: auto; }
table { width: 100%; border-collapse: collapse; }
thead { color: white; background: var(--ink); font-size: .8rem; }
th, td { padding: 12px clamp(5px, 1.2vw, 15px); text-align: center; }
thead th { white-space: nowrap; }
tr > :first-child { width: 100%; text-align: left; }
tbody td { font: 700 .9rem/1.3 var(--mono); white-space: nowrap; }
tbody tr + tr, .matches li + li { border-top: 2px solid var(--ink); }
tbody tr:nth-child(even), .matches li:nth-child(even) { background: var(--background); }
.set-count { display: block; font-size: .75rem; }
.points strong {
  display: inline-block;
  min-width: 2ch;
  padding: 3px 6px;
  border: 2px solid var(--ink);
  background: var(--yellow);
}

.matches { margin: 0; padding: 0; list-style: none; }
.matches li { display: grid; justify-items: start; gap: 10px; }
.matches li, .schedule-empty, .notice { padding: clamp(12px, 2vw, 20px); }
.matchup {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 2px 8px;
  margin: 0;
  font-weight: 800;
}
.match-separator { color: var(--muted); }
.match-score { display: flex; flex-wrap: wrap; gap: 6px; margin: 0; }
.match-score div, .match-open {
  display: flex;
  align-items: baseline;
  gap: 7px;
  padding: 4px 7px;
  border: 2px solid var(--ink);
  font: 700 .8rem/1.3 var(--mono);
}
.match-score div { background: var(--blue); }
.match-score dd { margin: 0; font-size: .95rem; }
.match-open { border-style: dashed; }
.schedule-empty, .notice, .notice p, .results-actions p, .score-help { margin: 0; }
.notice, .results-actions, .form-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
.results-actions { justify-content: flex-end; }
form {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  width: 100%;
  padding: 12px;
  border: 2px solid var(--ink);
  background: var(--background);
}
.score-help, .form-actions { flex-basis: 100%; }
.score-help { font-size: .875rem; }
label { display: grid; gap: 4px; font-weight: 700; }
button, input {
  padding: 6px 9px;
  border: 2px solid var(--ink);
  border-radius: 0;
  color: var(--ink);
  background: var(--tile-surface);
  font: inherit;
}
button { min-height: 36px; box-shadow: 2px 2px 0 var(--ink); font-weight: 700; cursor: pointer; }
button:not(:disabled):hover, button[aria-pressed='true'], button[type='submit'] { background: var(--yellow); }
button:disabled { opacity: .65; cursor: default; }
input { width: 6.5rem; font-family: var(--mono); }

@media (max-width: 800px) {
  .staffel-content { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 420px) {
  thead { font-size: .72rem; }
  tbody td { font-size: .8rem; }
  .points strong { padding-inline: 3px; }
}
</style>
