<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { addPlayer, ApiError, createTeam, loadPlayers, loadTeams, type Team } from '../api'
import messages from './TeamAdmin.i18n.json'

const props = defineProps<{ accessToken: string }>()
const { t } = useI18n({ useScope: 'local', messages })
const controller = new AbortController()
const { signal } = controller
onUnmounted(() => controller.abort())

const teams = ref<Team[]>([])
const selected = ref<number>()
const players = ref<string[] | null>(null)
const creating = ref(false)
const teamName = ref('')
const playerName = ref('')
const busy = ref(false)
const error = ref('')
const loaded = ref(false)

async function run(action: () => Promise<void>) {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    await action()
  } catch (e) {
    const status = e instanceof ApiError ? e.status : 0
    error.value = t(status === 409 ? 'duplicate' : [401, 403].includes(status) ? 'denied' : 'failed')
  } finally {
    busy.value = false
  }
}

function refresh() {
  return run(async () => {
    teams.value = await loadTeams(signal)
    loaded.value = true
  })
}
onMounted(refresh)

function selectTeam() {
  const id = selected.value
  playerName.value = ''
  players.value = null
  if (id) return run(async () => {
    players.value = await loadPlayers(id, props.accessToken, signal)
  })
}

function saveTeam() {
  if (!teamName.value.trim()) return
  return run(async () => {
    const team = await createTeam(teamName.value.trim(), props.accessToken, signal)
    teams.value.push(team)
    teams.value.sort((a, b) => a.name.localeCompare(b.name, 'de'))
    selected.value = team.id
    players.value = []
    teamName.value = playerName.value = ''
    creating.value = false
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
      <button v-if="loaded && !creating" :disabled="busy" @click="creating = true; error = ''">
        {{ t('add') }}
      </button>
    </header>
    <p v-if="error" role="alert">{{ error }}</p>
    <button v-if="!loaded && !busy" @click="refresh">{{ t('retry') }}</button>
    <form v-if="creating" @submit.prevent="saveTeam">
      <label>{{ t('team') }}
        <input v-model="teamName" maxlength="255" required :disabled="busy" />
      </label>
      <button :disabled="busy || !teamName.trim()">{{ t('save') }}</button>
      <button type="button" class="secondary" :disabled="busy"
        @click="creating = false; teamName = ''; error = ''">{{ t('cancel') }}</button>
    </form>
    <template v-else-if="loaded">
      <p v-if="!teams.length">{{ t('empty') }}</p>
      <label v-else>{{ t('select') }}
        <select v-model="selected" :disabled="busy" @change="selectTeam">
          <option disabled :value="undefined">{{ t('choose') }}</option>
          <option v-for="team in teams" :key="team.id" :value="team.id">{{ team.name }}</option>
        </select>
      </label>
      <button v-if="selected && !players && !busy" @click="selectTeam">{{ t('retry') }}</button>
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
button { cursor: pointer; }
button:not(.secondary) { color: white; background: var(--accent); }
button:disabled { opacity: .6; cursor: default; }
ul { padding: 0; list-style: none; }
li { padding: 14px 4px; border-bottom: 1px solid var(--line); }
p { color: var(--muted); }
[role="alert"] { color: var(--accent); }
</style>
