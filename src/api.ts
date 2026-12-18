export const api = import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, '') ?? ''

export type Session = { username: string, accessToken: string, expiresAt: number, role?: string }

export type Liga = { id: number, kuerzel: string }
export type Team = { id: number, name: string }
export type Staffel = { id: number, jahr: number, halbjahr: number, ligaId: number, bezeichnung: string }
export type Spiel = { id: number, heimTeamId: number, auswaertsTeamId: number }

export class ApiError extends Error {
  constructor(readonly status: number) {
    super(`HTTP ${status}`)
  }
}

async function request<T>(path: string, signal: AbortSignal, post?: { token: string, body: object }): Promise<T> {
  const response = await fetch(api + path, {
    signal,
    ...(post && {
      method: 'POST',
      headers: { Authorization: `Bearer ${post.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(post.body),
    }),
  })
  if (!response.ok) throw new ApiError(response.status)
  return response.json()
}

export function loadScheduleOptions(signal: AbortSignal) {
  return Promise.all([
    request<Liga[]>('/ligen', signal),
    request<Team[]>('/teams', signal),
    request<Staffel[]>('/staffeln', signal),
  ])
}

export function createStaffel(body: Omit<Staffel, 'id'>, token: string, signal: AbortSignal) {
  return request<Staffel>('/staffeln', signal, { token, body })
}

export function getSchedule(staffelId: number, signal: AbortSignal) {
  return request<Spiel[]>(`/staffeln/${staffelId}/spielplan`, signal)
}

export function createSchedule(staffelId: number, teamIds: number[], token: string, signal: AbortSignal) {
  return request<Spiel[]>(`/staffeln/${staffelId}/spielplan`, signal, { token, body: { teamIds } })
}
