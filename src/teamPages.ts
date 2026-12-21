import { computed, ref, watch } from 'vue'

const teamsPerPage = 10

function normalizeName(name: string) {
  return name.normalize('NFC').toLocaleLowerCase('de')
}

export function useTeamPages<T>(teams: () => readonly T[], nameOf: (team: T) => string) {
  const search = ref('')
  const page = ref(1)
  const filtered = computed(() => {
    const query = normalizeName(search.value.trim())
    return query ? teams().filter(team => normalizeName(nameOf(team)).includes(query)) : teams()
  })
  const pageCount = computed(() => Math.max(1, Math.ceil(filtered.value.length / teamsPerPage)))
  const visibleTeams = computed(() => {
    const offset = (page.value - 1) * teamsPerPage
    return filtered.value.slice(offset, offset + teamsPerPage)
  })

  watch(search, () => { page.value = 1 }, { flush: 'sync' })
  watch(pageCount, count => { page.value = Math.min(page.value, count) })

  function showTeam(matches: (team: T) => boolean) {
    const index = filtered.value.findIndex(matches)
    if (index >= 0) page.value = Math.floor(index / teamsPerPage) + 1
  }

  return { search, page, pageCount, visibleTeams, showTeam }
}
