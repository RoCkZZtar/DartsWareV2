<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  ApiError, createSchedule, createStaffel, getSchedule, loadScheduleOptions,
  type Liga, type Spiel, type Staffel, type Team,
} from '../api'
import messages from './ScheduleCreator.i18n.json'
import SeasonOverview from './SeasonOverview.vue'

const props = defineProps<{ accessToken: string }>()
const { t } = useI18n({ useScope: 'local', messages })
const controller = new AbortController()
const { signal } = controller
const loading = ref(true)
const loadFailed = ref(false)
const saving = ref(false)
const error = ref('')
const leagues = ref<Liga[]>([])
const groups = ref<Staffel[]>([])
const teams = ref<Team[]>([])
const schedules = ref(new Map<number, Spiel[]>())
const checking = ref(false)
const checkFailed = ref(false)
const success = ref('')
const leagueNames = computed(() => new Map(leagues.value.map(league => [league.id, league.kuerzel])))
const teamNames = computed(() => new Map(teams.value.map(team => [team.id, team.name])))

const today = new Date()
const year = ref(today.getFullYear())
const half = ref(today.getMonth() < 6 ? 1 : 2)
const leagueId = ref<number>()
const groupId = ref<number | null>(null)
const name = ref('Gesamt')
const teamIds = ref<number[]>([])
const seasonGroups = computed(() => groups.value.filter(group =>
  group.jahr === year.value && group.halbjahr === half.value,
))
const rows = computed(() => seasonGroups.value.map(group => {
  const games = schedules.value.get(group.id) ?? []
  const members = new Set(games.flatMap(game => [game.heimTeamId, game.auswaertsTeamId]))
  return { ...group, league: leagueNames.value.get(group.ligaId), games, members }
}))
const assignments = computed(() => {
  const assigned = new Map<number, string>()
  for (const row of rows.value) {
    for (const id of row.members) {
      assigned.set(id, t('assignment', { league: row.league, group: row.bezeichnung }))
    }
  }
  return assigned
})
const availableGroups = computed(() => rows.value.filter(group =>
  group.ligaId === leagueId.value && !group.games.length,
))
const selected = computed(() => availableGroups.value.find(group => group.id === groupId.value))
const duplicate = computed(() => !selected.value && rows.value.find(group =>
  group.ligaId === leagueId.value && group.bezeichnung === name.value.trim(),
))
const ready = computed(() => !loading.value && !loadFailed.value && !checking.value && !checkFailed.value)
const canSubmit = computed(() => ready.value && leagueId.value && (selected.value || name.value.trim()) &&
  !duplicate.value && teamIds.value.length >= 2 && !saving.value &&
  teamIds.value.every(id => !assignments.value.has(id)))

watch([year, half], () => {
  teamIds.value = []
  success.value = ''
})

watch([leagueId, year, half], () => {
  groupId.value = availableGroups.value[0]?.id ?? null
})

// Alle Ligen der Saison prüfen. Beim Wechsel dürfen alte Antworten die neue Auswahl nicht ändern.
watch([year, half, groups], async (_, __, onCleanup) => {
  const check = new AbortController()
  onCleanup(() => check.abort())
  checking.value = true
  checkFailed.value = false
  schedules.value = new Map()
  try {
    const entries = await Promise.all(seasonGroups.value.map(async group =>
      [group.id, await getSchedule(group.id, check.signal)] as const,
    ))
    if (check.signal.aborted) return
    schedules.value = new Map(entries)
    teamIds.value = teamIds.value.filter(id => teamNames.value.has(id) && !assignments.value.has(id))
    if (!selected.value) groupId.value = availableGroups.value[0]?.id ?? null
  } catch {
    if (!check.signal.aborted) checkFailed.value = true
  } finally {
    if (!check.signal.aborted) checking.value = false
  }
})

async function load() {
  loading.value = true
  loadFailed.value = false
  try {
    const [ligen, teamList, staffeln] = await loadScheduleOptions(signal)
    leagues.value = ligen
    teams.value = teamList
    groups.value = staffeln
  } catch {
    loadFailed.value = true
  } finally {
    loading.value = false
  }
}

onMounted(load)
onUnmounted(() => controller.abort())

async function submit() {
  if (!canSubmit.value || !leagueId.value) return
  saving.value = true
  error.value = ''
  success.value = ''
  let group: Staffel | undefined = selected.value
  const isNew = !group
  try {
    if (!group) {
      group = await createStaffel({
        ligaId: leagueId.value, jahr: year.value, halbjahr: half.value, bezeichnung: name.value.trim(),
      }, props.accessToken, signal)
      groups.value.push(group)
      groupId.value = group.id
    }
    const games = await createSchedule(group.id, teamIds.value, props.accessToken, signal)
    schedules.value.set(group.id, games)
    success.value = t('success', { league: leagueNames.value.get(group.ligaId), group: group.bezeichnung })
    teamIds.value = []
    leagueId.value = undefined
    name.value = 'Gesamt'
  } catch (cause) {
    const errors: Record<number, string> = {
      400: 'invalid', 401: 'expired', 403: 'forbidden', 404: 'notFound',
      409: group ? 'conflict' : 'groupConflict',
    }
    const key = cause instanceof ApiError ? errors[cause.status] : undefined
    error.value = (isNew && group ? t('created') + ' ' : '') + t(key ?? 'failed')
    if (cause instanceof ApiError && cause.status === 409) await load()
  } finally {
    saving.value = false
  }
}

</script>

<template>
  <section class="creator">
    <h2>{{ t('title') }}</h2>
    <p v-if="loading" role="status">{{ t('loading') }}</p>
    <template v-else-if="loadFailed || !leagues.length">
      <p role="alert">{{ t(loadFailed ? 'loadError' : 'missing') }}</p>
      <button type="button" @click="load">{{ t('retry') }}</button>
    </template>
    <form v-else @submit.prevent="submit" @change="error = ''">
      <fieldset :disabled="saving">
        <legend>{{ t('season') }}</legend>
        <div class="fields">
          <label>{{ t('league') }}
            <select v-model="leagueId" name="ligaId" required>
              <option disabled :value="undefined">{{ t('choose') }}</option>
              <option v-for="league in leagues" :key="league.id" :value="league.id">{{ league.kuerzel }}</option>
            </select>
          </label>
          <label>{{ t('year') }}
            <input v-model.number="year" name="jahr" type="number" min="1" max="9999" required />
          </label>
          <label>{{ t('half') }}
            <select v-model="half" name="halbjahr">
              <option :value="1">{{ t('first') }}</option>
              <option :value="2">{{ t('second') }}</option>
            </select>
          </label>
          <label v-if="ready && availableGroups.length">{{ t('group') }}
            <select v-model="groupId" name="staffelId">
              <option v-for="group in availableGroups" :key="group.id" :value="group.id">
                {{ group.bezeichnung }}
              </option>
              <option :value="null">{{ t('newGroup') }}</option>
            </select>
          </label>
          <label v-if="ready && !selected">{{ t('name') }}
            <input v-model="name" name="bezeichnung" required maxlength="100" />
          </label>
        </div>
        <p v-if="ready && duplicate" role="alert">{{ t(duplicate.games.length ? 'scheduled' : 'duplicate') }}</p>
      </fieldset>
      <p v-if="checking" role="status">{{ t('checking') }}</p>
      <template v-else-if="checkFailed">
        <p role="alert">{{ t('checkFailed') }}</p>
        <button type="button" @click="load">{{ t('retry') }}</button>
      </template>
      <fieldset v-else :disabled="saving">
        <legend>{{ t('teams') }}</legend>
        <div class="teams">
          <label v-for="team in teams" :key="team.id">
            <input v-model="teamIds" type="checkbox" name="teamIds" :value="team.id"
              :disabled="assignments.has(team.id)" />
            <span>{{ team.name }}<small v-if="assignments.has(team.id)">{{ assignments.get(team.id) }}</small></span>
          </label>
        </div>
        <p v-if="teams.length - assignments.size < 2" role="status">{{ t('insufficient') }}</p>
        <p v-else role="status">{{ teamIds.length < 2 ? t('minimum') :
          t('count', { teams: teamIds.length, games: teamIds.length * (teamIds.length - 1) }) }}</p>
      </fieldset>
      <p>{{ t('format') }}</p>
      <p v-if="error" role="alert">{{ error }}</p>
      <button type="submit" :disabled="!canSubmit">{{ t(saving ? 'saving' : 'title') }}</button>
    </form>
    <p v-if="success" class="success" role="status">{{ success }}</p>
    <SeasonOverview v-if="ready" :rows="rows" :team-names="teamNames" :year="year" :half="half" />
  </section>
</template>

<style scoped>
.creator {
  width: min(840px, 92%);
  margin: clamp(24px, 5vw, 64px) auto;
  overflow-wrap: anywhere;
}

h2 { font: 650 clamp(25px, 4vw, 34px)/1.2 var(--display); margin: 0 0 24px; }
p { color: var(--muted); line-height: 1.5; margin: 0 0 16px; }
[role="alert"] { color: #ffabaa; }
fieldset {
  min-width: 0;
  border: 0;
  border-top: 1px solid var(--line);
  margin: 0 0 24px;
  padding: 16px 0 0;
}

legend { padding: 0 14px 0 0; font: 600 19px var(--display); }
fieldset p { margin: 14px 0 0; }
.fields, .teams {
  display: grid;
  gap: 12px;
  grid-template-columns: repeat(auto-fit, minmax(min(165px, 100%), 1fr));
}

label { display: grid; min-width: 0; gap: 8px; font-size: 15px; }
button, select, input:not([type="checkbox"]), .teams label {
  min-width: 0;
  min-height: 46px;
  padding: 10px 12px;
  border: 1px solid var(--line);
  border-radius: 9px;
  color: inherit;
  font: inherit;
  background: #14141f;
}

.teams { grid-template-columns: repeat(auto-fill, minmax(min(225px, 100%), 1fr)); }
.teams label { display: flex; align-items: center; cursor: pointer; }
.teams label:has(input[disabled]) { color: var(--muted); background: transparent; cursor: not-allowed; }
.teams small { display: block; margin-top: 4px; }
.success { margin-top: 16px; color: var(--accent); }
.teams label:has(:checked) { border-color: var(--accent); background: #282235; }
input[type="checkbox"] { width: 18px; height: 18px; margin: 0; flex: none; accent-color: var(--accent); }
button { background: var(--accent); color: var(--background); font-weight: 650; cursor: pointer; }
button:disabled { opacity: .5; cursor: default; }
:focus-visible { outline: 2px solid var(--accent); outline-offset: 3px; }
</style>
