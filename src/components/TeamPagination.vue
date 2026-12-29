<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import messages from './TeamPagination.i18n.json'

const props = defineProps<{ page: number; count: number; busy?: boolean }>()
const emit = defineEmits<{ change: [page: number] }>()
const { t } = useI18n({ useScope: 'local', messages })

function goTo(page: number) {
  if (!props.busy && page >= 1 && page <= props.count) emit('change', page)
}
</script>

<template>
  <nav v-if="count > 1" class="team-pages" :aria-label="t('pages')">
    <button type="button" class="secondary" :disabled="busy" :aria-disabled="page === 1"
      @click="goTo(page - 1)">{{ t('previous') }}</button>
    <span role="status" aria-atomic="true">{{ t('status', { page, count }) }}</span>
    <button type="button" class="secondary" :disabled="busy" :aria-disabled="page === count"
      @click="goTo(page + 1)">{{ t('next') }}</button>
  </nav>
</template>

<style scoped>
.team-pages { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 12px; }
.team-pages span { font: 700 .875rem/1.3 var(--mono); }
button {
  min-height: 44px; padding: 8px 10px; font: inherit; font-weight: 700; color: inherit;
  border: 2px solid var(--ink); border-radius: 0; background: var(--tile-surface);
  box-shadow: 3px 3px 0 var(--ink); cursor: pointer;
}
button:not(:disabled, [aria-disabled='true']):hover { background: var(--yellow); }
button:disabled, button[aria-disabled='true'] { color: var(--muted); box-shadow: none; cursor: default; }
button:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
</style>
