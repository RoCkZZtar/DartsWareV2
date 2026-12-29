<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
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
const playerAdded = ref(false)
const rosterHeading = ref<HTMLHeadingElement>()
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
  playerAdded.value = false
  error.value = ''
}

function changePage(next: number) {
  page.value = next
  clearSelection()
}

watch(search, clearSelection, { flush: 'sync' })

function selectTeam(id: number, focusRoster = false) {
  if (busy.value) return
  selected.value = id
  playerUsername.value = ''
  playerAdded.value = false
  playerOptions.value = []
  players.value = null
  if (focusRoster) void nextTick(() => rosterHeading.value?.focus())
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
  if (!id || !username || busy.value) return
  playerAdded.value = false
  return run(async () => {
    const roster = await addPlayer(id, username, props.accessToken, signal)
    if (selected.value !== id) return
    players.value = roster
    playerOptions.value = playerOptions.value.filter(player => player.username !== username)
    playerUsername.value = ''
    playerAdded.value = true
  })
}
</script>

<template>
  <section class="team-admin team-directory" :aria-busy="busy">
    <header class="team-banner">
      <h2>{{ t('title') }}</h2>
      <button v-if="loaded" type="button" class="team-action" :disabled="busy" aria-haspopup="dialog" @click="openDialog">
        <span aria-hidden="true">+</span> {{ t('save') }}
      </button>
    </header>
    <p v-if="error && (!loaded || !selectedTeam)" class="team-message" role="alert">{{ error }}</p>
    <button v-if="!loaded && !busy" type="button" class="team-action" @click="refresh">{{ t('retry') }}</button>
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
          <button type="button" class="team-action secondary" :disabled="busy" @click="dialog?.close()">{{ t('cancel') }}</button>
          <button type="submit" class="team-action" :disabled="busy || !draft.name">{{ t('save') }}</button>
        </footer>
      </form>
    </dialog>
    <div v-if="loaded" class="admin-columns">
      <div>
        <label class="team-search">{{ t('searchTeams') }}
          <input v-model="search" type="search" :disabled="busy" />
        </label>
        <p v-if="!teams.length" class="team-message">{{ t('empty') }}</p>
        <p v-else-if="!visibleTeams.length" class="team-message" role="status">{{ t('noSearchResults') }}</p>
        <ul v-else class="team-list" :aria-label="t('title')">
          <li v-for="team in visibleTeams" :key="team.id">
            <button type="button" class="team-card team-option" :aria-pressed="team.id === selected"
              :aria-controls="team.id === selected ? 'team-roster' : undefined"
              :disabled="busy" @click="selectTeam(team.id, true)">
              <span class="team-type" :class="{ 'is-home': team.heimmannschaft }">
                {{ t(team.heimmannschaft ? 'home' : 'guest') }}
              </span>
              <strong>{{ team.name }}</strong>
              <span class="team-address">{{ teamAddress(team) }}</span>
            </button>
          </li>
        </ul>
        <TeamPagination :page="page" :count="pageCount" :busy="busy" @change="changePage" />
      </div>
      <div v-if="selectedTeam">
        <section id="team-roster" class="roster" aria-labelledby="team-roster-title">
          <div class="roster-heading">
            <h3 id="team-roster-title" ref="rosterHeading" tabindex="-1">{{ selectedTeam.name }}</h3>
            <span v-if="players" class="roster-count">{{ t('roster') }} ({{ players.length }})</span>
          </div>
          <label class="visibility roster-visibility">
            <input type="checkbox" :checked="selectedTeam.heimmannschaft" :disabled="busy"
              @click.prevent="toggleHomeTeam(selectedTeam)" />
            {{ t('homeTeam') }}
          </label>
          <p v-if="error" class="roster-feedback" role="alert">{{ error }}</p>
          <p v-if="busy" class="roster-feedback" role="status">{{ t('loading') }}</p>
          <template v-if="players">
            <form v-if="playerOptions.length" class="player-form" @submit.prevent="savePlayer">
              <label>{{ t('player') }}
                <select v-model="playerUsername" required :disabled="busy">
                  <option value="" disabled>{{ t('choosePlayer') }}</option>
                  <option v-for="player in playerOptions" :key="player.username" :value="player.username">
                    {{ player.firstName }} {{ player.lastName }} ({{ player.username }})
                  </option>
                </select>
              </label>
              <button type="submit" class="team-action" :disabled="busy || !playerUsername">
                <span aria-hidden="true">+</span> {{ t('addPlayer') }}
              </button>
            </form>
            <p v-else class="roster-feedback">{{ t('noPlayerOptions') }}</p>
            <p v-if="playerAdded" class="roster-feedback" role="status">{{ t('playerAdded') }}</p>
            <ul v-if="players.length" class="roster-list">
              <li v-for="(name, index) in players" :key="index">{{ name }}</li>
            </ul>
            <p v-else class="roster-empty">{{ t('noPlayers') }}</p>
          </template>
          <button v-else-if="!busy" type="button" class="team-action roster-retry" @click="selectTeam(selectedTeam.id)">
            {{ t('retry') }}
          </button>
        </section>
        <TeamTitles v-if="selectedTeam.heimmannschaft" :key="selectedTeam.id"
          :team="selectedTeam" :access-token="accessToken" />
      </div>
      <p v-else-if="visibleTeams.length" class="team-message choose-team">{{ t('chooseTeam') }}</p>
    </div>
    <p v-if="busy && (!loaded || !selectedTeam)" class="team-message" role="status">{{ t('loading') }}</p>
  </section>
</template>

<style scoped>
.admin-columns { display: grid; grid-template-columns: minmax(0, 1fr); gap: 24px; align-items: start; }
.choose-team { display: none; }

.team-type, .roster-count {
  justify-self: start;
  width: fit-content;
  padding: 3px 7px;
  border: 2px solid var(--ink);
  background: var(--tile-surface);
  font: 700 .75rem/1.25 var(--mono);
}
.team-type.is-home { background: var(--yellow); }
.team-address { font-size: .875rem; color: var(--muted); }
.team-address:empty { display: none; }

.roster {
  --roster-padding: clamp(12px, 2.2vw, 24px);
  border: var(--edge);
  background: var(--tile-surface);
  box-shadow: var(--shadow);
}
.roster-heading {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: var(--roster-padding);
  border-bottom: var(--edge);
  background: var(--blue);
}
h3 { margin: 0; font: 900 clamp(20px, 2.6vw, 30px)/1.15 var(--display); }
.roster-heading h3 { scroll-margin-block: calc(var(--topbar-height) + 20px) 20px; }
.roster-heading h3:focus-visible { outline: 3px solid var(--accent); outline-offset: 3px; }
.roster-count { white-space: nowrap; }
.visibility { display: flex; align-items: center; gap: 8px; }
.visibility input { width: 18px; height: 18px; flex: none; margin: 0; accent-color: var(--ink); }
.roster-visibility { padding: 12px var(--roster-padding); min-height: 46px; }

.player-form {
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  gap: 12px 16px;
  padding: var(--roster-padding);
  border-block: 2px solid var(--ink);
  background: var(--yellow);
}
.player-form label { flex: 1 1 240px; font: 700 .875rem/1.3 var(--mono); }
.player-form .team-action { min-height: 46px; }
label { display: grid; gap: 8px; min-width: 0; }
.roster-list { padding: 0; margin: 0; list-style: none; }
.roster-list li, .roster-empty {
  padding: 12px var(--roster-padding);
  border-top: 2px solid var(--ink);
}
.roster-list li { font-weight: 700; }
.player-form + .roster-list li:first-child, .player-form + .roster-empty { border-top: 0; }
.roster-empty, .roster-feedback { margin: 0; color: var(--muted); }
.roster-feedback { padding: 12px var(--roster-padding); }
.roster-retry { margin: 0 var(--roster-padding) var(--roster-padding); }
[role='alert'] { color: var(--accent); font-weight: 700; }

dialog {
  width: min(540px, calc(100% - 32px)); max-height: 90dvh; padding: 0; color: inherit;
  background: var(--tile-surface); border: var(--edge); box-shadow: var(--shadow);
}
dialog::backdrop { background: rgb(25 20 15 / 48%); }
dialog form {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(128px, 1fr);
  gap: 18px 12px;
  padding: 0 16px 16px;
}
dialog h3, dialog p, .wide, footer { grid-column: 1 / -1; margin: 0; }
dialog h3 { margin-inline: -16px; padding: 14px 16px; background: var(--orange); border-bottom: var(--edge); }
footer { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 10px; margin-top: 6px; }

@media (min-width: 800px) {
  .admin-columns { grid-template-columns: minmax(0, 2fr) minmax(0, 3fr); gap: 24px; }
  .choose-team { display: block; margin: 0; }
}

@media (max-width: 440px) {
  dialog form { grid-template-columns: minmax(0, 1fr); }
  .player-form .team-action { width: 100%; }
}
</style>
