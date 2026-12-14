<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{ role?: string }>()

const badge = computed(() => {
  switch (props.role) {
    case 'TEAM_LEADER': return { label: 'Teamleader', color: 'green' }
    case 'ADMIN': return { label: 'admin', color: 'yellow' }
    case 'HAUPTADMIN': return { label: 'Hauptadmin', color: 'red' }
    default: return null
  }
})
</script>

<template>
  <span v-if="badge" class="badge" :class="badge.color">{{ badge.label }}</span>
</template>

<style scoped>
.badge {
  flex: none;
  padding: 2px 6px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 700;
  line-height: 1.4;
}
.green { background: #b6efc8; color: #123b20; }
.yellow { background: #ffe487; color: #453400; }
.red { background: #ffb4b4; color: #550c0c; }
</style>
