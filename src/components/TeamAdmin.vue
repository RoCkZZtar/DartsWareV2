<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { addPlayer, ApiError, createTeam, loadPlayers, loadTeams, setHeimmannschaft, type Team } from '../api'
import messages from './TeamAdmin.i18n.json'
import TeamTitles from './TeamTitles.vue'

const emit = defineEmits<{ homeTeamsChanged: [] }>()
const props = defineProps<{ accessToken: string }>()
const { t } = useI18n({ useScope: 'local', messages })
const controller = new AbortController()
const { signal } = controller
onUnmounted(() => controller.abort())

const teams = ref<Team[]>([])
const teamsPerPage = 10
const page = ref(1)
const pageCount = computed(() => Math.max(1, Math.ceil(teams.value.length / teamsPerPage)))
const visibleTeams = computed(() => {
  const offset = (page.value - 1) * teamsPerPage
  return teams.value.slice(offset, offset + teamsPerPage)
})
const selected = ref<number>()
const players = ref<string[] | null>(null)
const dialog = ref<HTMLDialogElement>()
const emptyTeam = { name: '', plz: '', ort: '', strasse: '', hausnummer: '', heimmannschaft: false }
const draft = ref({ ...emptyTeam })
const dialogError = ref('')

function openDialog() {
  draft.value = { ...emptyTeam }
  dialogError.value = ''
  dialog.value?.showModal()
}
const playerName = ref('')
const busy = ref(false)
const error = ref('')
const loaded = ref(false)

async function run(action: () => Promise<void>, duplicateKey: 'duplicate' | 'duplicateTeam' = 'duplicate') {
  if (busy.value) return
  const target = duplicateKey === 'duplicateTeam' ? dialogError : error
  busy.value = true
  target.value = ''
  try {
    await action()
  } catch (e) {
    const status = e instanceof ApiError ? e.status : 0
    if (status === 409) target.value = t(duplicateKey)
    else target.value = t([401, 403].includes(status) ? 'denied' : 'failed')
  } finally {
    busy.value = false
  }
}

function refresh() {
  return run(async () => {
    teams.value = await loadTeams(signal)
    const selectedIndex = teams.value.findIndex(team => team.id === selected.value)
    page.value = selectedIndex < 0
      ? Math.min(page.value, pageCount.value)
      : Math.floor(selectedIndex / teamsPerPage) + 1
    loaded.value = true
  })
}
onMounted(refresh)

function changePage(step: number) {
  const next = page.value + step
  if (busy.value || next < 1 || next > pageCount.value) return
  page.value = next
  selected.value = undefined
  players.value = null
  playerName.value = ''
  error.value = ''
}

function selectTeam(id: number) {
  selected.value = id
  playerName.value = ''
  players.value = null
  return run(async () => {
    players.value = await loadPlayers(id, props.accessToken, signal)
  })
}

function teamAddress({ strasse, hausnummer, plz, ort }: Team) {
  const street = [strasse, hausnummer].filter(Boolean).join(' ')
  const city = [plz, ort].filter(Boolean).join(' ')
  return [street, city].filter(Boolean).join(', ')
}

async function saveTeam() {
  if (!draft.value.name.trim()) return
  let saved = false
  await run(async () => {
    const team = await createTeam(draft.value, props.accessToken, signal)
    if (team.heimmannschaft) emit('homeTeamsChanged')
    selected.value = team.id
    players.value = []
    playerName.value = ''
    dialog.value?.close()
    saved = true
  }, 'duplicateTeam')
  if (saved) {
    await refresh()
    if (error.value) loaded.value = false
  }
}

const selectedTeam = computed(() => teams.value.find(team => team.id === selected.value))

function toggleHomeTeam(team: Team) {
  return run(async () => {
    const value = !team.heimmannschaft
    await setHeimmannschaft(team.id, value, props.accessToken, signal)
    team.heimmannschaft = value
    emit('homeTeamsChanged')
  })
}

function savePlayer() {
  const id = selected.value
  if (!id || !playerName.value.trim()) return
  return run(async () => {
    players.value = await addPlayer(id, playerName.value.trim(), props.accessToken, signal)
    playerName.value = ''
  })
}
</script>

<template>
  <section class="team-admin" :aria-busy="busy">
    <header>
      <h2>{{ t('title') }}</h2>
      <button v-if="loaded" :disabled="busy" aria-haspopup="dialog" @click="openDialog">
        {{ t('add') }}
      </button>
    </header>
    <p v-if="error" role="alert">{{ error }}</p>
    <button v-if="!loaded && !busy" @click="refresh">{{ t('retry') }}</button>
    <dialog ref="dialog" aria-labelledby="team-heading" @cancel="busy && $event.preventDefault()">
      <form @submit.prevent="saveTeam">
        <h3 id="team-heading">{{ t('save') }}</h3>
        <label class="wide">{{ t('team') }} *
          <input v-model.trim="draft.name" name="name" maxlength="255" autofocus required :disabled="busy" />
        </label>
        <label>{{ t('street') }}
          <input v-model.trim="draft.strasse" name="strasse" maxlength="255" :disabled="busy" />
        </label>
        <label>{{ t('number') }}
          <input v-model.trim="draft.hausnummer" name="hausnummer" maxlength="20" :disabled="busy" />
        </label>
        <label>{{ t('city') }}
          <input v-model.trim="draft.ort" name="ort" autocomplete="address-level2" maxlength="255" :disabled="busy" />
        </label>
        <label>{{ t('zip') }}
          <input v-model.trim="draft.plz" name="plz" autocomplete="postal-code" maxlength="20" :disabled="busy" />
        </label>
        <label class="wide visibility">
          <input v-model="draft.heimmannschaft" type="checkbox" name="heimmannschaft" :disabled="busy" />
          {{ t('homeTeam') }}
        </label>
        <p v-if="dialogError" role="alert">{{ dialogError }}</p>
        <footer>
          <button type="button" class="secondary" :disabled="busy" @click="dialog?.close()">{{ t('cancel') }}</button>
          <button :disabled="busy || !draft.name">{{ t('save') }}</button>
        </footer>
      </form>
    </dialog>
    <template v-if="loaded">
      <p v-if="!teams.length">{{ t('empty') }}</p>
      <ul v-else class="team-list" :aria-label="t('title')">
        <li v-for="team in visibleTeams" :key="team.id">
          <button type="button" class="secondary team-option" :aria-pressed="team.id === selected"
            :disabled="busy" @click="selectTeam(team.id)">
            <strong>{{ team.name }}</strong>
            <span class="team-type">{{ t(team.heimmannschaft ? 'home' : 'guest') }}</span>
            <span class="team-address">{{ teamAddress(team) }}</span>
          </button>
        </li>
      </ul>
      <nav v-if="pageCount > 1" class="team-pages" :aria-label="t('pages')">
        <button type="button" class="secondary" :disabled="busy" :aria-disabled="page === 1"
          @click="changePage(-1)">{{ t('previousPage') }}</button>
        <span role="status" aria-atomic="true">{{ t('pageStatus', { page, count: pageCount }) }}</span>
        <button type="button" class="secondary" :disabled="busy" :aria-disabled="page === pageCount"
          @click="changePage(1)">{{ t('nextPage') }}</button>
      </nav>
      <label v-if="selectedTeam" class="visibility">
        <input type="checkbox" :checked="selectedTeam.heimmannschaft" :disabled="busy"
          @click.prevent="toggleHomeTeam(selectedTeam)" />
        {{ t('homeTeam') }}
      </label>
      <button v-if="selectedTeam && !players && !busy" @click="selectTeam(selectedTeam.id)">{{ t('retry') }}</button>
      <section v-if="players">
        <h3>{{ t('roster') }} ({{ players.length }})</h3>
        <form @submit.prevent="savePlayer">
          <label>{{ t('player') }}
            <input v-model="playerName" maxlength="150" required :disabled="busy" />
          </label>
          <button :disabled="busy || !playerName.trim()">{{ t('addPlayer') }}</button>
        </form>
        <ul v-if="players.length">
          <li v-for="name in players" :key="name">{{ name }}</li>
        </ul>
        <p v-else>{{ t('noPlayers') }}</p>
      </section>
      <TeamTitles v-if="selectedTeam?.heimmannschaft" :key="selectedTeam.id"
        :team="selectedTeam" :access-token="accessToken" />
    </template>
    <p v-if="busy" role="status">{{ t('loading') }}</p>
  </section>
</template>

<style scoped>
.team-admin { width: min(760px, 92%); margin: clamp(24px, 5vw, 64px) auto; overflow-wrap: anywhere; }
header, form { display: flex; flex-wrap: wrap; align-items: end; gap: 12px; }
header { justify-content: space-between; align-items: center; margin-bottom: 24px; }
h2, h3 { font: 650 30px/1.2 var(--display); margin: 0; }
h3 { font-size: 23px; margin: 32px 0 16px; }
form { background: var(--tile-surface); padding: 20px; border-radius: var(--tile-radius); }
label { display: grid; flex: 1 1 230px; gap: 8px; min-width: 0; }
input, button {
  min-width: 0; min-height: 46px; padding: 10px 14px; font: inherit; color: inherit;
  border: 1px solid var(--line); border-radius: 9px; background: var(--background);
}
.visibility { display: flex; align-items: center; gap: 8px; }
.visibility input { min-height: auto; }
button { cursor: pointer; }
button:not(.secondary) { color: white; background: var(--accent); }
button:disabled, button[aria-disabled="true"] { opacity: .6; cursor: default; }
button:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.team-pages { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 0 0 16px; }
.team-pages button { padding-inline: 10px; }
ul { padding: 0; list-style: none; }
li { padding: 14px 4px; border-bottom: 1px solid var(--line); }
.team-list { display: grid; gap: 8px; }
.team-list li { padding: 0; border: 0; }
.team-option {
  width: 100%; display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between;
  gap: 4px 16px; text-align: left;
}
.team-option:not(:disabled):hover, .team-option[aria-pressed="true"] { border-color: var(--accent); }
.team-option[aria-pressed="true"] { box-shadow: inset 3px 0 var(--accent); }
.team-type, .team-address { font-size: .875em; color: var(--muted); }
.team-address { flex-basis: 100%; }
.team-address:empty { display: none; }
p { color: var(--muted); }
[role="alert"] { color: var(--accent); }
dialog {
  width: min(540px, 92vw); max-height: 90dvh; padding: 0; color: inherit;
  background: var(--tile-surface); border: 1px solid var(--line); border-radius: var(--tile-radius);
  box-shadow: 0 18px 70px #20170d40;
}
dialog::backdrop { background: rgb(25 20 15 / 48%); }
dialog form { display: grid; grid-template-columns: minmax(0, 2fr) minmax(128px, 1fr); gap: 18px 12px; }
dialog h3, dialog p, .wide, footer { grid-column: 1 / -1; margin: 0; }
footer { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 10px; margin-top: 6px; }
@media (max-width: 440px) {
  dialog form { grid-template-columns: minmax(0, 1fr); }
}
</style>
