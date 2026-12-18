<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import leagues from '../data/league-standings.json'
import messages from './LeagueStandings.i18n.json'

const props = defineProps<{ team?: string }>()
const { t } = useI18n({ useScope: 'local', messages })
</script>

<template>
  <div class="standings">
    <h2>{{ t('title') }}</h2>
    <p id="standings-sample-data" class="sample-note">{{ t('sampleData') }}</p>
    <div class="league-grid">
      <div v-for="league in leagues.filter(item => !props.team || props.team === item.team)" :key="league.team" class="league">
        <table aria-describedby="standings-sample-data">
          <caption>{{ league.team }}</caption>
          <thead>
            <tr>
              <th scope="col">{{ t('name') }}</th>
              <th scope="col">{{ t('games') }}</th>
              <th scope="col">{{ t('points') }}</th>
              <th scope="col">{{ t('sets') }}</th>
              <th scope="col">{{ t('legs') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="entry in league.standings"
              :key="entry.name"
              :class="{ 'club-team': entry.name === league.team }"
            >
              <th scope="row">{{ entry.name }}</th>
              <td>{{ entry.games }}</td>
              <td>{{ entry.points }}</td>
              <td>{{ entry.sets.won }}:{{ entry.sets.lost }}</td>
              <td>{{ entry.legs.won }}:{{ entry.legs.lost }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>

<style scoped>
.standings {
  width: min(1200px, calc(100% - clamp(24px, 8vw, 136px)));
  margin: clamp(24px, 5vw, 64px) auto;
}

h2 { margin: 0 0 8px; font: bold clamp(38px, 6vw, 72px)/1 var(--display); letter-spacing: -.05em; }

.sample-note {
  margin: 0 0 12px;
  color: var(--muted);
  font-size: 13px;
}

.league-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(450px, 100%), 1fr));
  gap: clamp(16px, 3vw, 28px);
}

.league {
  min-width: 0;
  overflow: auto;
  border: 1px solid var(--line);
  border-radius: var(--tile-radius);
  background: var(--tile-surface);
}

table {
  width: 100%;
  border-collapse: collapse;
  font-size: clamp(13px, 1.4vw, 15px);
}

caption {
  background: #25251f;
  color: var(--background);
  padding: 18px clamp(10px, 2vw, 22px);
  font: 650 clamp(20px, 2.8vw, 26px)/1.2 var(--display);
  text-align: start;
}

tbody tr { border-top: 1px solid var(--line); }

th,
td {
  padding: 12px clamp(6px, 1.2vw, 15px);
  text-align: end;
}

th:first-child {
  padding-inline-start: clamp(10px, 2vw, 22px);
  text-align: start;
  overflow-wrap: anywhere;
}

:is(th, td):last-child {
  padding-inline-end: clamp(10px, 2vw, 22px);
}

thead th {
  color: var(--muted);
  font-weight: 600;
}

tbody th {
  font-weight: 500;
}

td {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.club-team {
  background: #f5e4d9;
  color: var(--accent);
}

.club-team th {
  font-weight: 700;
}
</style>
