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
.team-pages { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 0 0 16px; }
button {
  min-height: 46px; padding: 8px 10px; font: inherit; color: inherit;
  border: 1px solid var(--line); border-radius: 9px; background: var(--background); cursor: pointer;
}
button:disabled, button[aria-disabled='true'] { opacity: .6; cursor: default; }
button:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
</style>
