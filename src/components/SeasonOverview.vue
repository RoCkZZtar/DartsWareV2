<script setup lang="ts">
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { getSchedule, type Spiel, type StaffelUebersicht } from '../api'
import messages from './ScheduleCreator.i18n.json'

const { t } = useI18n({ useScope: 'local', messages })
defineProps<{
  rows: StaffelUebersicht[]
  teamNames: Map<number, string>
  year: number
  half: number
}>()
const expanded = ref<number>()
const games = ref<Spiel[]>()
const failed = ref(false)
const retry = ref(0)

watch([expanded, retry], async ([id], _, onCleanup) => {
  games.value = undefined
  failed.value = false
  if (id === undefined) return

  const controller = new AbortController()
  onCleanup(() => controller.abort())
  try {
    const result = await getSchedule(id, controller.signal)
    if (!controller.signal.aborted) games.value = result
  } catch {
    if (!controller.signal.aborted) failed.value = true
  }
})
</script>

<template>
  <section class="overview">
    <h3 id="season-heading">{{ t('overview', { half, year }) }}</h3>
    <p v-if="!rows.length">{{ t('empty') }}</p>
    <table v-else aria-labelledby="season-heading">
      <thead>
        <tr>
          <th scope="col">{{ t('league') }}</th>
          <th scope="col">{{ t('group') }}</th>
          <th scope="col">{{ t('teams') }}</th>
          <th scope="col">{{ t('schedule') }}</th>
        </tr>
      </thead>
      <tbody v-for="row in rows" :key="row.id">
        <tr>
          <th scope="row">{{ row.ligaKuerzel }}</th>
          <td>{{ row.bezeichnung }}</td>
          <td>
            <template v-if="row.teamIds.length">
              <div v-for="id in row.teamIds" :key="id">{{ teamNames.get(id) }}</div>
            </template>
            <template v-else>–</template>
          </td>
          <td>
            <button v-if="row.anzahlSpiele" type="button" :aria-expanded="expanded === row.id"
              :aria-controls="`games-${row.id}`"
              @click="expanded = expanded === row.id ? undefined : row.id">
              {{ t('games', { count: row.anzahlSpiele }) }}
            </button>
            <span v-else>{{ t('pending') }}</span>
          </td>
        </tr>
        <tr v-if="row.anzahlSpiele" v-show="expanded === row.id" :id="`games-${row.id}`">
          <td colspan="4">
            <template v-if="expanded === row.id && failed">
              <p role="alert">{{ t('scheduleFailed') }}</p>
              <button type="button" @click="retry++">{{ t('retry') }}</button>
            </template>
            <p v-else-if="expanded === row.id && !games" role="status">{{ t('loadingGames') }}</p>
            <table v-else-if="expanded === row.id" :aria-label="t('assignment', { league: row.ligaKuerzel, group: row.bezeichnung })">
              <thead>
                <tr><th scope="col">{{ t('home') }}</th><th scope="col">{{ t('away') }}</th></tr>
              </thead>
              <tbody>
                <tr v-for="game in games" :key="game.id">
                  <td>{{ teamNames.get(game.heimTeamId) }}</td>
                  <td>{{ teamNames.get(game.auswaertsTeamId) }}</td>
                </tr>
              </tbody>
            </table>
          </td>
        </tr>
      </tbody>
    </table>
  </section>
</template>

<style scoped>
.overview { margin-top: 32px; border-radius: var(--tile-radius); background: var(--tile-surface); padding: clamp(12px, 2vw, 24px); overflow-x: auto; }
h3 { font: 600 20px/1.35 var(--display); }
p, span { color: var(--muted); }
table { width: 100%; border-collapse: collapse; line-height: 1.5; text-align: left; }
th, td { padding: 12px; border-bottom: 1px solid var(--line); }
thead { background: var(--tile-surface); color: var(--muted); }
th[scope="row"] { color: var(--accent); }
table table { table-layout: fixed; background: var(--background); }
button {
  min-height: 44px;
  padding: 0;
  border: none;
  background: transparent;
  color: var(--accent);
  font: inherit;
  cursor: pointer;
  white-space: nowrap;
}
button[aria-expanded]::after {
  content: '';
  display: inline-block;
  margin-left: 8px;
  width: 6px;
  height: 6px;
  border: solid currentColor;
  border-width: 0 2px 2px 0;
  transform: translateY(-2px) rotate(45deg);
}
button[aria-expanded="true"]::after { transform: rotate(225deg); }
@media (max-width: 600px) {
  table { font-size: 13px; }
  th, td { padding: 10px 4px; }
  th[scope="col"] { white-space: nowrap; }
}
</style>
