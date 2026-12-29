export const api = import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, '') ?? ''

export type Session = { username: string, accessToken: string, expiresAt: number, role?: string }
export type AssignableUserRole = 'MEMBER' | 'TEAM_LEADER' | 'ADMIN'

export async function changeUserRole(username: string, role: AssignableUserRole, token: string, signal: AbortSignal) {
  const account = await request<{ id: string, role: AssignableUserRole }>(
    `/users/${encodeURIComponent(username)}/role`, signal, { token, method: 'PATCH', body: { role } },
  )
  if (account?.id !== username || account.role !== role) throw new Error('Unconfirmed role change')
  return account
}

export type Erfolg = {
  id: number, titel: string, position: number, saisonId: number, jahr: number, halbjahr: number, teamId: number | null
}
export type SpielerKonto = { username: string, firstName: string | null, lastName: string | null }
export type TeamScoring = {
  id: number, datum: string | null, jahr: number, halbjahr: number, gegner: string,
  spiele: number, gegnerSpiele: number, saetze: number | null, gegnerSaetze: number | null,
}
export type SpielerProfil = {
  spieler: SpielerKonto,
  teams: { team: Pick<Team, 'id' | 'name'>, scoring: TeamScoring[], erfolge: Erfolg[] }[],
}

export function loadPlayerProfile(token: string, signal: AbortSignal) {
  return request<SpielerProfil>('/auth/me', signal, { token })
}

export function saveErfolg(body: Omit<Erfolg, 'id' | 'saisonId'>, id: number | null, token: string, signal: AbortSignal) {
  const path = id === null ? '/erfolge' : `/erfolge/${id}`
  return request<Erfolg>(path, signal, { token, method: id === null ? 'POST' : 'PUT', body })
}

export async function loadErfolge(teamId: number, signal: AbortSignal) {
  const rows = await request<Erfolg[]>(`/erfolge?teamId=${teamId}`, signal)
  if (!Array.isArray(rows)) throw new Error('Invalid achievements')
  return rows
}

type SpielerSchluessel = { spielername: string | null, username: string | null }
export type SpielerStatistik = {
  name: string, spiele: number | null, legs: number | null, schluessel?: SpielerSchluessel,
}
type SpielerSaison = { jahr: number, halbjahr: number, spieler: SpielerStatistik[] }

export async function loadTeamStatistics(id: number, signal: AbortSignal, token?: string) {
  const path = `/teams/${id}/spielerstatistik`
  const season = token
    ? await request<SpielerSaison>(path + '/bearbeitung', signal, { token })
    : await request<SpielerSaison>(path, signal)
  if (!Array.isArray(season?.spieler)) throw new Error('Invalid player statistics')
  return season
}

export async function saveTeamStatistics(
  id: number,
  body: Pick<SpielerSaison, 'jahr' | 'halbjahr'> & { schluessel: SpielerSchluessel, spiele: number, legs: number },
  token: string,
  signal: AbortSignal,
) {
  const response = await fetch(api + `/teams/${id}/spielerstatistik/bearbeitung`, {
    method: 'PUT', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body), signal,
  })
  if (!response.ok) throw new ApiError(response.status)
}

export type Liga = { id: number, kuerzel: string }
export type Team = { id: number, name: string, heimmannschaft: boolean,
  plz?: string | null, ort?: string | null, strasse?: string | null, hausnummer?: string | null }
type StaffelRequest = { jahr: number, halbjahr: number, ligaId: number, bezeichnung: string }
export type Staffel = StaffelRequest & { id: number, saisonId: number, ligaKuerzel: string }
export type StaffelUebersicht = Staffel & { teamIds: number[], anzahlSpiele: number }
export type Spiel = { id: number, heimTeamId: number, auswaertsTeamId: number }

export type Score = { heimLegs: number, auswaertsLegs: number, heimSaetze: number | null, auswaertsSaetze: number | null }
export type Match = Spiel & { ergebnis: Score | null }

export const loadStaffeln = (signal: AbortSignal) => request<StaffelUebersicht[]>('/staffeln', signal)

export function saveScore(id: number, score: Score, token: string, signal: AbortSignal) {
  return request<Match>(`/spiele/${id}/ergebnis`, signal, { token, method: 'PUT', body: score })
}

export class ApiError extends Error {
  constructor(readonly status: number) {
    super(`HTTP ${status}`)
  }
}

async function request<T>(path: string, signal: AbortSignal, options?: { token: string, body?: object, method?: 'PUT' | 'POST' | 'PATCH' }): Promise<T> {
  const response = await fetch(api + path, {
    signal,
    ...(options && {
      method: options.method ?? (options.body ? 'POST' : 'GET'),
      headers: { Authorization: `Bearer ${options.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(options.body),
    }),
  })
  if (!response.ok) throw new ApiError(response.status)
  return response.json()
}

export function loadScheduleOptions(signal: AbortSignal) {
  return Promise.all([
    request<Liga[]>('/ligen', signal),
    request<Team[]>('/teams', signal),
  ])
}

export async function getSeason(jahr: number, halbjahr: number, signal: AbortSignal) {
  const rows = await request<StaffelUebersicht[]>(`/staffeln?jahr=${jahr}&halbjahr=${halbjahr}`, signal)
  // Ältere Server liefern keine Belegungen. Fehlende Angaben dürfen keine Teams freigeben.
  const assigned = new Set<number>()
  if (!Array.isArray(rows)) throw new Error('Invalid season')
  for (const row of rows) {
    if (row.jahr !== jahr || row.halbjahr !== halbjahr || !Number.isSafeInteger(row.id) ||
      !Number.isSafeInteger(row.ligaId) || !row.ligaKuerzel || !row.bezeichnung ||
      !Number.isSafeInteger(row.anzahlSpiele) || row.anzahlSpiele < 0 ||
      !Array.isArray(row.teamIds) || (row.anzahlSpiele > 0 && row.teamIds.length < 2)) {
      throw new Error('Incomplete season')
    }
    for (const id of row.teamIds) {
      if (!Number.isSafeInteger(id) || id <= 0 || assigned.has(id)) throw new Error('Invalid team assignment')
      assigned.add(id)
    }
  }
  return rows
}

export function createStaffel(body: StaffelRequest, token: string, signal: AbortSignal) {
  return request<Staffel>('/staffeln', signal, { token, body })
}

export function getSchedule(staffelId: number, signal: AbortSignal) {
  return request<Match[]>(`/staffeln/${staffelId}/spielplan`, signal)
}

export function createSchedule(staffelId: number, teamIds: number[], token: string, signal: AbortSignal) {
  return request<Spiel[]>(`/staffeln/${staffelId}/spielplan`, signal, { token, body: { teamIds } })
}

export const loadTeams = (signal: AbortSignal) => request<Team[]>('/teams', signal)

export const loadHomeTeams = (signal: AbortSignal) => request<Team[]>('/teams?heimmannschaft=true', signal)

export async function setHeimmannschaft(id: number, value: boolean, token: string, signal: AbortSignal) {
  const response = await fetch(api + `/teams/${id}/heimmannschaft`, {
    method: 'PATCH', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(value), signal,
  })
  if (!response.ok) throw new ApiError(response.status)
}

type TeamInput = { name: string, heimmannschaft: boolean, plz: string, ort: string, strasse: string, hausnummer: string }

export function createTeam(team: TeamInput, token: string, signal: AbortSignal) {
  return request<Team>('/teams', signal, { token, method: 'PUT', body: team })
}

export function loadPlayers(id: number, token: string, signal: AbortSignal) {
  return request<string[]>(`/teams/${id}/spieler`, signal, { token })
}

export function loadPlayerOptions(id: number, token: string, signal: AbortSignal) {
  return request<SpielerKonto[]>(`/teams/${id}/spieler/auswahl`, signal, { token })
}

export function addPlayer(id: number, username: string, token: string, signal: AbortSignal) {
  return request<string[]>(`/teams/${id}/spieler`, signal, { token, body: { username } })
}
