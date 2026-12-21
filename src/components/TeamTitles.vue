<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { ApiError, loadErfolge, saveErfolg, type Erfolg, type Team } from '../api'
import messages from './TeamAdmin.i18n.json'

const props = defineProps<{ team: Team, accessToken: string }>()
const { t } = useI18n({ useScope: 'local', messages })
const controller = new AbortController()
onUnmounted(() => controller.abort())
const titles = ref<Erfolg[]>([])
const ready = ref(false)
const busy = ref(false)
const error = ref('')
const notice = ref('')
type Draft = Pick<Erfolg, 'titel' | 'position' | 'jahr' | 'halbjahr'> & { id: number | null }
const draft = ref<Draft | null>(null)

async function load() {
  busy.value = true
  error.value = ''
  try {
    const rows = await loadErfolge(props.team.id, controller.signal)
    titles.value = rows.filter(row => row.teamId === props.team.id)
    ready.value = true
  } catch {
    error.value = t('failed')
  } finally {
    busy.value = false
  }
}
onMounted(load)

function edit(row?: Erfolg) {
  const now = new Date()
  draft.value = row ? { ...row } : {
    id: null, titel: '', position: 1, jahr: now.getFullYear(), halbjahr: now.getMonth() < 6 ? 1 : 2,
  }
  error.value = ''
  notice.value = ''
}

async function save() {
  if (!draft.value?.titel.trim() || busy.value) return
  const { id, titel, position, jahr, halbjahr } = draft.value
  busy.value = true
  error.value = ''
  try {
    const saved = await saveErfolg({ titel, position, jahr, halbjahr, teamId: props.team.id }, id,
      props.accessToken, controller.signal)
    titles.value = [...titles.value.filter(row => row.id !== saved.id), saved]
      .sort((a, b) => b.jahr - a.jahr || b.halbjahr - a.halbjahr || a.position - b.position ||
        a.titel.localeCompare(b.titel, 'de') || a.id - b.id)
    draft.value = null
    notice.value = t('titleSaved')
  } catch (e) {
    error.value = t(e instanceof ApiError && [401, 403].includes(e.status) ? 'denied' : 'failed')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <section class="titles" :aria-busy="busy">
    <h3>{{ t('titlesFor', { team: team.name }) }}</h3>
    <p v-if="error" role="alert">{{ error }}</p>
    <p v-if="notice" role="status">{{ notice }}</p>
    <template v-if="ready">
      <ul v-if="titles.length">
        <li v-for="row in titles" :key="row.id">
          <div><strong>{{ row.titel }}</strong><br>{{ t('titleDetails', row) }}</div>
          <button :disabled="busy || !!draft" :aria-label="t('editNamed', { name: row.titel })"
            @click="edit(row)">{{ t('editTitle') }}</button>
        </li>
      </ul>
      <p v-else>{{ t('noTitles') }}</p>
      <button v-if="!draft" @click="edit()">{{ t('newTitle') }}</button>
      <form v-else @submit.prevent="save">
        <fieldset :disabled="busy">
          <legend>{{ t(draft.id === null ? 'newTitle' : 'editTitle') }}</legend>
          <label>{{ t('awardName') }}<input v-model.trim="draft.titel" maxlength="255" required></label>
          <label>{{ t('place') }}<input v-model.number="draft.position" type="number" min="1" max="2147483647" required></label>
          <label>{{ t('year') }}<input v-model.number="draft.jahr" type="number" min="1" max="9999" required></label>
          <label>{{ t('half') }}<select v-model="draft.halbjahr"><option :value="1">1</option><option :value="2">2</option></select></label>
          <button type="button" @click="draft = null; error = ''">{{ t('cancel') }}</button>
          <button :disabled="!draft.titel">{{ t('saveTitle') }}</button>
        </fieldset>
      </form>
    </template>
    <p v-else-if="busy" role="status">{{ t('loading') }}</p>
    <button v-else @click="load">{{ t('retry') }}</button>
  </section>
</template>

<style scoped>
.titles { margin-top: 32px; }
h3 { font: 650 23px/1.2 var(--display); }
ul { padding: 0; list-style: none; }
li { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 12px 0; border-bottom: 1px solid var(--line); }
fieldset { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 160px), 1fr)); gap: 12px; min-width: 0; padding: 16px; border: 1px solid var(--line); }
legend { font-weight: bold; }
label { display: grid; gap: 6px; }
label:first-of-type { grid-column: 1 / -1; }
input, select, button { min-width: 0; min-height: 44px; padding: 8px 12px; color: inherit; background: var(--tile-surface); border: 1px solid var(--line); border-radius: 9px; font: inherit; }
button { cursor: pointer; }
form button:last-child { background: var(--accent); color: white; }
</style>
