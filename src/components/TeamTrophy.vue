<script setup lang="ts">
defineProps<{ place: 1 | 2 | 3 }>()
</script>

<template>
  <svg viewBox="0 0 160 128" aria-hidden="true" fill="none" stroke="currentColor"
    stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">
    <ellipse cx="82" cy="118" rx="50" ry="5" fill="currentColor" opacity=".16" stroke="none" />
    <path d="M22 6q0 13 12 13-12 0-12 13 0-13-12-13 12 0 12-13ZM139 65q0 10 10 10-10 0-10 10 0-10-10-10 10 0 10-10Z"
      stroke-width="2.5" fill="#fffdf6" />
    <g v-if="place === 1" fill="#ffcc25">
      <path d="M50 25H23Q21 61 60 66v-9Q34 51 33 34h17ZM110 25h27q2 36-37 41v-9q26-6 27-23h-17Z" />
      <path d="M72 69h16q-5 20 12 25v6H60v-6q17-5 12-25Z" />
      <path d="M44 19h72q-1 55-36 56T44 19Z" />
      <path d="M103 22q0 39-25 51 32 0 36-51Z" fill="#ed9017" stroke="none" />
      <path d="M54 31q1 15 7 21" stroke="#fff9cd" stroke-width="6" />
      <rect x="40" y="12" width="80" height="10" rx="4" fill="#ffe781" />
      <path d="M80 31l5 10 11 1-8 8 2 11-10-5-10 5 2-11-8-8 11-1Z" fill="#fff6bb" stroke-width="2.7" />
      <path d="M60 94h40M55 100h50l4 17H51Z" fill="currentColor" />
      <rect x="65" y="105" width="30" height="7" stroke="none" />
    </g>
    <g v-else-if="place === 2" fill="#c5d5e7">
      <path d="M72 70h16l8 30H64Z" />
      <path d="M35 23Q63 23 80 9q17 14 45 14-1 53-45 67Q36 76 35 23Z" />
      <path d="M80 20q15 10 35 12-4 35-35 47Q49 67 45 32q20-2 35-12Z" fill="#fafcff" />
      <path d="M80 22v55q29-13 33-43-18-2-33-12" fill="#9cb1cc" stroke="none" />
      <circle cx="80" cy="49" r="19" fill="#fffdf6" />
      <circle cx="80" cy="49" r="11" />
      <path d="M80 49l29-29 1-9 9-7v9h9l-8 8-11-1" fill="var(--orange)" />
      <path d="M55 99h50l5 18H50Z" fill="currentColor" />
      <rect x="65" y="105" width="30" height="7" stroke="none" />
    </g>
    <g v-else fill="#f3a267">
      <path d="M38 10h30l27 46-26 13Z" fill="#ff8051" />
      <path d="M53 12l24 42" stroke="#fffdf6" stroke-width="6" />
      <path d="M92 10h30L91 69 65 56Z" fill="#405ed0" />
      <path d="M107 13 85 54" stroke="#fffdf6" stroke-width="6" />
      <rect x="68" y="49" width="24" height="18" rx="5" />
      <circle cx="80" cy="85" r="33" />
      <circle cx="80" cy="85" r="25" fill="#ffcca0" />
      <path d="M80 68l5 11 12 1-9 9 2 12-10-6-10 6 2-12-9-9 12-1Z" stroke-width="2.7" />
    </g>
  </svg>
</template>
