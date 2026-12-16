const TOKEN_KEY = 'fesb-script:token'

export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

export function setToken(token: string | null) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token)
    else localStorage.removeItem(TOKEN_KEY)
  } catch {
    /* ignore */
  }
}

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

async function send(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers)
  const token = getToken()
  if (token) headers.set('Authorization', `Bearer ${token}`)
  let res: Response
  try {
    res = await fetch(path, { ...init, headers })
  } catch {
    throw new ApiError(0, 'Poslužitelj nije dostupan.')
  }
  if (!res.ok) {
    const data = (await res.json().catch(() => null)) as { error?: string } | null
    throw new ApiError(res.status, data?.error ?? 'Došlo je do pogreške.')
  }
  return res
}

/** JSON request/response helper. */
export async function api<T>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, ...rest } = init
  const headers = new Headers(rest.headers)
  if (json !== undefined) headers.set('Content-Type', 'application/json')
  const res = await send(path, { ...rest, headers, body: json !== undefined ? JSON.stringify(json) : rest.body })
  return (res.status === 204 ? null : await res.json()) as T
}

/** Fetches a binary response (used for downloads). */
export async function apiBlob(path: string): Promise<Blob> {
  return (await send(path)).blob()
}

/** Upload headers: metadata goes into a header, the raw file into the request body. */
export function uploadInit(meta: object, file?: File): RequestInit {
  const headers: Record<string, string> = { 'X-Script-Meta': encodeURIComponent(JSON.stringify(meta)) }
  if (file) {
    headers['X-File-Name'] = encodeURIComponent(file.name)
    headers['Content-Type'] = 'application/octet-stream'
  }
  return { headers, body: file }
}
