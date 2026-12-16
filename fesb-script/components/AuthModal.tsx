import { useState, type FormEvent } from 'react'
import { useAuth } from '../context/AuthContext'

export type AuthMode = 'login' | 'register'

interface Props {
  mode: AuthMode
  onModeChange: (mode: AuthMode) => void
  onClose: () => void
  onSuccess: (message: string) => void
}

export default function AuthModal({ mode, onModeChange, onClose, onSuccess }: Props) {
  const { login, register } = useAuth()
  const [identifier, setIdentifier] = useState('')
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    const err = mode === 'login' ? await login(identifier, password) : await register(username, email, password)
    setBusy(false)
    if (err) return setError(err)
    onSuccess(mode === 'login' ? 'Uspješno ste prijavljeni.' : 'Račun je kreiran, dobrodošli!')
    onClose()
  }

  const switchMode = (next: AuthMode) => {
    setError(null)
    onModeChange(next)
  }

  return (
    <div className="modal modal-open" role="dialog" aria-modal="true">
      <div className="modal-box max-w-md">
        <button className="btn btn-sm btn-circle btn-ghost absolute right-2 top-2" onClick={onClose} aria-label="Zatvori">
          ✕
        </button>

        <div role="tablist" className="tabs tabs-border mb-4">
          <a role="tab" className={`tab ${mode === 'login' ? 'tab-active' : ''}`} onClick={() => switchMode('login')}>
            Prijava
          </a>
          <a role="tab" className={`tab ${mode === 'register' ? 'tab-active' : ''}`} onClick={() => switchMode('register')}>
            Registracija
          </a>
        </div>

        <form onSubmit={submit} className="flex flex-col gap-3">
          {mode === 'login' ? (
            <label className="form-control">
              <span className="label-text mb-1">Korisničko ime ili e-mail</span>
              <input
                className="input input-bordered w-full"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                autoComplete="username"
                required
                autoFocus
              />
            </label>
          ) : (
            <>
              <label className="form-control">
                <span className="label-text mb-1">Korisničko ime</span>
                <input
                  className="input input-bordered w-full"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoComplete="username"
                  required
                  autoFocus
                />
              </label>
              <label className="form-control">
                <span className="label-text mb-1">E-mail adresa</span>
                <input
                  type="email"
                  className="input input-bordered w-full"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  required
                />
              </label>
            </>
          )}

          <label className="form-control">
            <span className="label-text mb-1">Lozinka</span>
            <input
              type="password"
              className="input input-bordered w-full"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              required
            />
          </label>

          {error && (
            <div role="alert" className="alert alert-error alert-soft py-2 text-sm">
              {error}
            </div>
          )}

          <button type="submit" className="btn btn-primary mt-1" disabled={busy}>
            {busy && <span className="loading loading-spinner loading-sm" />}
            {mode === 'login' ? 'Prijavi se' : 'Registriraj se'}
          </button>

          {mode === 'login' && (
            <p className="text-xs opacity-60">
              Demo računi: <code>demo / demo123</code> (korisnik), <code>admin / admin123</code> (administrator).
            </p>
          )}
        </form>
      </div>
      <div className="modal-backdrop" onClick={onClose} />
    </div>
  )
}
