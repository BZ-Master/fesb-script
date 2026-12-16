import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { api, authEvents, tokenStore } from '../api/client'
import type { User } from '../api/types'

const GUEST_KEY = 'fesb.guest'

interface AuthState {
  user: User | null
  /** true dok se pri pokretanju provjerava spremljena prijava */
  loading: boolean
  /** korisnik je odabrao "Nastavi kao gost" */
  guest: boolean
  login: (identifier: string, password: string) => Promise<User>
  register: (username: string, email: string, password: string) => Promise<User>
  logout: () => void
  continueAsGuest: () => void
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(() => !!tokenStore.get())
  const [guest, setGuest] = useState(() => localStorage.getItem(GUEST_KEY) === '1')

  useEffect(() => {
    if (!tokenStore.get()) return
    api
      .me()
      .then((r) => setUser(r.user))
      .catch(() => tokenStore.clear())
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    const onUnauthorized = () => {
      tokenStore.clear()
      setUser(null)
    }
    authEvents.addEventListener('unauthorized', onUnauthorized)
    return () => authEvents.removeEventListener('unauthorized', onUnauthorized)
  }, [])

  const finishLogin = (token: string, u: User) => {
    tokenStore.set(token)
    localStorage.removeItem(GUEST_KEY)
    setGuest(false)
    setUser(u)
    return u
  }

  const value: AuthState = {
    user,
    loading,
    guest,
    login: async (identifier, password) => {
      const r = await api.login(identifier, password)
      return finishLogin(r.token, r.user)
    },
    register: async (username, email, password) => {
      const r = await api.register(username, email, password)
      return finishLogin(r.token, r.user)
    },
    logout: () => {
      tokenStore.clear()
      setUser(null)
    },
    continueAsGuest: () => {
      localStorage.setItem(GUEST_KEY, '1')
      setGuest(true)
    },
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// oxlint-disable-next-line react/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth mora biti unutar AuthProvider')
  return ctx
}
