<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Spiel, Staffel } from '../api'
import messages from './ScheduleCreator.i18n.json'

const { t } = useI18n({ useScope: 'local', messages })
defineProps<{
  rows: (Staffel & { league?: string, games: Spiel[], members: Set<number> })[]
  teamNames: Map<number, string>
  year: number
  half: number
}>()
const expanded = ref<number>()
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
          <th scope="row">{{ row.league }}</th>
          <td>{{ row.bezeichnung }}</td>
          <td>
            <template v-if="row.members.size">
              <div v-for="id in row.members" :key="id">{{ teamNames.get(id) }}</div>
            </template>
            <template v-else>–</template>
          </td>
          <td>
            <button v-if="row.games.length" type="button" :aria-expanded="expanded === row.id"
              :aria-controls="`games-${row.id}`"
              @click="expanded = expanded === row.id ? undefined : row.id">
              {{ t('games', { count: row.games.length }) }}
            </button>
            <span v-else>{{ t('pending') }}</span>
          </td>
        </tr>
        <tr v-if="row.games.length" v-show="expanded === row.id" :id="`games-${row.id}`">
          <td colspan="4">
            <table v-if="expanded === row.id" :aria-label="t('assignment', { league: row.league, group: row.bezeichnung })">
              <thead>
                <tr><th scope="col">{{ t('home') }}</th><th scope="col">{{ t('away') }}</th></tr>
              </thead>
              <tbody>
                <tr v-for="game in row.games" :key="game.id">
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
.overview { margin-top: 40px; }
h3 { font: 600 20px/1.35 var(--display); }
p, span { color: var(--muted); }
table { width: 100%; border-collapse: collapse; line-height: 1.5; text-align: left; }
th, td { padding: 12px; border-bottom: 1px solid var(--line); }
thead { background: #14141f; color: var(--muted); }
th[scope="row"] { color: var(--accent); }
table table { table-layout: fixed; background: #10101a; }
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
button::after {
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
