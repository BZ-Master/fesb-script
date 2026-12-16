import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Role, SessionUser } from '../types'
import { api, ApiError, getToken, setToken } from '../lib/api'

interface AuthResponse {
  user: SessionUser
  token: string
}

interface AuthContextValue {
  user: SessionUser | null
  role: Role
  /** True while the stored session is being verified on startup. */
  loading: boolean
  /** Each action resolves to an error message, or null on success. */
  login: (identifier: string, password: string) => Promise<string | null>
  register: (username: string, email: string, password: string) => Promise<string | null>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

const errorMessage = (e: unknown) => (e instanceof ApiError ? e.message : 'Došlo je do pogreške.')

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null)
  const [loading, setLoading] = useState(() => !!getToken())

  useEffect(() => {
    if (!getToken()) return
    api<{ user: SessionUser }>('/api/auth/me')
      .then((r) => setUser(r.user))
      .catch((e) => {
        if (e instanceof ApiError && e.status === 401) setToken(null)
      })
      .finally(() => setLoading(false))
  }, [])

  const startSession = useCallback(({ user: u, token }: AuthResponse) => {
    setToken(token)
    setUser(u)
  }, [])

  const login = useCallback(
    async (identifier: string, password: string) => {
      try {
        startSession(await api<AuthResponse>('/api/auth/login', { method: 'POST', json: { identifier, password } }))
        return null
      } catch (e) {
        return errorMessage(e)
      }
    },
    [startSession],
  )

  const register = useCallback(
    async (username: string, email: string, password: string) => {
      try {
        startSession(await api<AuthResponse>('/api/auth/register', { method: 'POST', json: { username, email, password } }))
        return null
      } catch (e) {
        return errorMessage(e)
      }
    },
    [startSession],
  )

  const logout = useCallback(async () => {
    try {
      await api('/api/auth/logout', { method: 'POST' })
    } catch {
      /* the local session is cleared regardless */
    }
    setToken(null)
    setUser(null)
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({ user, role: user?.role ?? 'guest', loading, login, register, logout }),
    [user, loading, login, register, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
