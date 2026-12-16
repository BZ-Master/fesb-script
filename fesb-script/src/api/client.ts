import type { AdminComment, AdminUser, Comment, Degree, Profile, Script, ScriptPage, User } from './types'

const TOKEN_KEY = 'fesb.token'

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t: string) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
}

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

/** Javlja aplikaciji da je prijava istekla (npr. da odjavi korisnika). */
export const authEvents = new EventTarget()

async function request<T>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const headers = new Headers(init.headers)
  const token = tokenStore.get()
  if (token) headers.set('Authorization', `Bearer ${token}`)
  let body = init.body
  if (init.json !== undefined) {
    headers.set('Content-Type', 'application/json')
    body = JSON.stringify(init.json)
  }

  let res: Response
  try {
    res = await fetch(`/api${path}`, { ...init, headers, body })
  } catch {
    throw new ApiError(0, 'Poslužitelj nije dostupan. Provjerite vezu i pokušajte ponovno.')
  }

  if (res.status === 204) return undefined as T
  const data = await res.json().catch(() => null)
  if (!res.ok) {
    if (res.status === 401 && token) authEvents.dispatchEvent(new Event('unauthorized'))
    throw new ApiError(res.status, data?.error || `Greška (${res.status}). Pokušajte ponovno.`)
  }
  return data as T
}

const qs = (params: Record<string, string | number | undefined | null>) => {
  const p = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') p.set(k, String(v))
  const s = p.toString()
  return s ? `?${s}` : ''
}

export interface ScriptQuery {
  degree?: number | string
  semester?: number | string
  course?: number | string
  search?: string
  sort?: string
  page?: number
  pageSize?: number
  author?: number
}

export const api = {
  // Prijava i registracija
  login: (identifier: string, password: string) =>
    request<{ token: string; user: User }>('/auth/login', { method: 'POST', json: { identifier, password } }),
  register: (username: string, email: string, password: string) =>
    request<{ token: string; user: User }>('/auth/register', { method: 'POST', json: { username, email, password } }),
  me: () => request<{ user: User }>('/auth/me'),

  // Katalog
  degrees: () => request<Degree[]>('/degrees'),

  // Skripte
  scripts: (q: ScriptQuery = {}) => request<ScriptPage>(`/scripts${qs({ ...q })}`),
  script: (id: number) => request<Script>(`/scripts/${id}`),
  createScript: (form: FormData) => request<Script>('/scripts', { method: 'POST', body: form }),
  updateScript: (id: number, form: FormData) => request<Script>(`/scripts/${id}`, { method: 'PUT', body: form }),
  deleteScript: (id: number) => request<void>(`/scripts/${id}`, { method: 'DELETE' }),
  downloadUrl: (id: number) => `/api/scripts/${id}/download`,

  // Ocjene
  rate: (id: number, value: number) =>
    request<{ myRating: number; avgRating: number | null; ratingCount: number }>(`/scripts/${id}/rating`, {
      method: 'PUT',
      json: { value },
    }),
  unrate: (id: number) =>
    request<{ myRating: null; avgRating: number | null; ratingCount: number }>(`/scripts/${id}/rating`, { method: 'DELETE' }),

  // Favoriti
  favorites: () => request<Script[]>('/scripts/favorites'),
  addFavorite: (id: number) => request<{ isFavorite: boolean }>(`/scripts/${id}/favorite`, { method: 'POST' }),
  removeFavorite: (id: number) => request<{ isFavorite: boolean }>(`/scripts/${id}/favorite`, { method: 'DELETE' }),

  // Komentari
  comments: (scriptId: number) => request<Comment[]>(`/scripts/${scriptId}/comments`),
  addComment: (scriptId: number, text: string) =>
    request<Comment>(`/scripts/${scriptId}/comments`, { method: 'POST', json: { text } }),
  editComment: (id: number, text: string) => request<Comment>(`/comments/${id}`, { method: 'PUT', json: { text } }),
  deleteComment: (id: number) => request<void>(`/comments/${id}`, { method: 'DELETE' }),

  // Profil
  profile: () => request<Profile>('/users/me'),
  changePassword: (currentPassword: string, newPassword: string) =>
    request<{ ok: true }>('/users/me/password', { method: 'PUT', json: { currentPassword, newPassword } }),

  // Administracija
  adminStats: () =>
    request<{ users: number; scripts: number; comments: number; ratings: number; downloads: number }>('/admin/stats'),
  adminComments: (search = '') => request<AdminComment[]>(`/admin/comments${qs({ search })}`),
  adminUsers: () => request<AdminUser[]>('/admin/users'),
  setAdmin: (id: number, admin: boolean) =>
    request<{ id: number; admin: boolean }>(`/admin/users/${id}`, { method: 'PATCH', json: { admin } }),
  deleteUser: (id: number) => request<void>(`/admin/users/${id}`, { method: 'DELETE' }),
  addDegree: (code: number, name: string) => request<unknown>('/degrees', { method: 'POST', json: { code, name } }),
  deleteDegree: (code: number) => request<void>(`/degrees/${code}`, { method: 'DELETE' }),
  addCourse: (name: string, semester: number, degreeCode: number) =>
    request<unknown>('/courses', { method: 'POST', json: { name, semester, degreeCode } }),
  deleteCourse: (id: number) => request<void>(`/courses/${id}`, { method: 'DELETE' }),
}
