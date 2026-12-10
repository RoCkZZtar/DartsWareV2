<script setup lang="ts">
defineProps<{
  title: string
}>()
</script>

<template>
  <header class="topbar">
    <h1>{{ title }}</h1>
  </header>
</template>

<style scoped>
.topbar {
  display: flex;
  align-items: center;
  min-height: 86px;
  padding: 16px clamp(20px, 4vw, 52px);
  border-bottom: 1px solid var(--line);
  background: #fff;
}

.topbar h1 {
  margin: 0;
  font-size: clamp(20px, 2.5vw, 27px);
  font-weight: 700;
  letter-spacing: -0.045em;
  overflow-wrap: anywhere;
}
</style>
