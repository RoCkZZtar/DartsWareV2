<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { addPlayer, ApiError, createTeam, loadPlayerOptions, loadPlayers, loadTeams,
  setHeimmannschaft, type SpielerKonto, type Team } from '../api'
import messages from './TeamAdmin.i18n.json'
import TeamTitles from './TeamTitles.vue'
import TeamPagination from './TeamPagination.vue'
import { useTeamPages } from '../teamPages'

const emit = defineEmits<{ homeTeamsChanged: [] }>()
const props = defineProps<{ accessToken: string }>()
const { t } = useI18n({ useScope: 'local', messages })
const controller = new AbortController()
const { signal } = controller
onUnmounted(() => controller.abort())

const teams = ref<Team[]>([])
const { search, page, pageCount, visibleTeams, showTeam } = useTeamPages(() => teams.value, team => team.name)
const selected = ref<number>()
const players = ref<string[] | null>(null)
const playerOptions = ref<SpielerKonto[]>([])
const dialog = ref<HTMLDialogElement>()
const emptyTeam = { name: '', plz: '', ort: '', strasse: '', hausnummer: '', heimmannschaft: false }
const draft = ref({ ...emptyTeam })
const dialogError = ref('')

function openDialog() {
  draft.value = { ...emptyTeam }
  dialogError.value = ''
  dialog.value?.showModal()
}
const playerUsername = ref('')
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
    showTeam(team => team.id === selected.value)
    loaded.value = true
  })
}
onMounted(refresh)

function clearSelection() {
  selected.value = undefined
  players.value = null
  playerUsername.value = ''
  playerOptions.value = []
  error.value = ''
}

function changePage(next: number) {
  page.value = next
  clearSelection()
}

watch(search, clearSelection, { flush: 'sync' })

function selectTeam(id: number) {
  selected.value = id
  playerUsername.value = ''
  playerOptions.value = []
  players.value = null
  return run(async () => {
    const [roster, options] = await Promise.all([
      loadPlayers(id, props.accessToken, signal),
      loadPlayerOptions(id, props.accessToken, signal),
    ])
    if (selected.value !== id) return
    players.value = roster
    playerOptions.value = options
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
    search.value = ''
    selected.value = team.id
    players.value = null
    playerOptions.value = []
    playerUsername.value = ''
    dialog.value?.close()
    saved = true
  }, 'duplicateTeam')
  if (saved) {
    await refresh()
    if (error.value) loaded.value = false
    else if (selected.value !== undefined) await selectTeam(selected.value)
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
  const username = playerUsername.value
  if (!id || !username) return
  return run(async () => {
    const roster = await addPlayer(id, username, props.accessToken, signal)
    if (selected.value !== id) return
    players.value = roster
    playerOptions.value = playerOptions.value.filter(player => player.username !== username)
    playerUsername.value = ''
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
      <label class="team-search">{{ t('searchTeams') }}
        <input v-model="search" type="search" :disabled="busy" />
      </label>
      <p v-if="!teams.length">{{ t('empty') }}</p>
      <p v-else-if="!visibleTeams.length" role="status">{{ t('noSearchResults') }}</p>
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
      <TeamPagination :page="page" :count="pageCount" :busy="busy" @change="changePage" />
      <label v-if="selectedTeam" class="visibility">
        <input type="checkbox" :checked="selectedTeam.heimmannschaft" :disabled="busy"
          @click.prevent="toggleHomeTeam(selectedTeam)" />
        {{ t('homeTeam') }}
      </label>
      <button v-if="selectedTeam && !players && !busy" @click="selectTeam(selectedTeam.id)">{{ t('retry') }}</button>
      <section v-if="players">
        <h3>{{ t('roster') }} ({{ players.length }})</h3>
        <form v-if="playerOptions.length" @submit.prevent="savePlayer">
          <label>{{ t('player') }}
            <select v-model="playerUsername" required :disabled="busy">
              <option value="" disabled>{{ t('choosePlayer') }}</option>
              <option v-for="player in playerOptions" :key="player.username" :value="player.username">
                {{ player.firstName }} {{ player.lastName }} ({{ player.username }})
              </option>
            </select>
          </label>
          <button :disabled="busy || !playerUsername">{{ t('addPlayer') }}</button>
        </form>
        <p v-else>{{ t('noPlayerOptions') }}</p>
        <ul v-if="players.length">
          <li v-for="(name, index) in players" :key="index">{{ name }}</li>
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
input, select, button {
  min-width: 0; min-height: 46px; padding: 10px 14px; font: inherit; color: inherit;
  border: 1px solid var(--line); border-radius: 9px; background: var(--background);
}
.visibility { display: flex; align-items: center; gap: 8px; }
.visibility input { min-height: auto; }
button { cursor: pointer; }
button:not(.secondary) { color: white; background: var(--accent); }
button:disabled { opacity: .6; cursor: default; }
button:focus-visible, .team-search input:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.team-search { width: min(100%, 360px); }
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
