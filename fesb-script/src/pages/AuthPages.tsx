// Sučelje za prijavu i registraciju (FZ-01) + "Nastavi kao gost" (FZ-09)
import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { FesbLogo, Wordmark } from '../components/Navbar'
import { Icon } from '../components/Icon'

function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <aside className="bg-base-100 border-base-300 relative hidden flex-col justify-between overflow-hidden border-r p-12 lg:flex">
        <div>
          <FesbLogo className="mb-8 h-14" />
          <p className="text-primary text-xs font-bold tracking-[0.2em] uppercase">Fakultet elektrotehnike, strojarstva i brodogradnje</p>
          <Wordmark className="mt-6 block text-5xl" />
          <p className="text-base-content/70 mt-4 max-w-md text-lg">
            Skripte, riješeni kolokviji i materijali za ispite – na jednom mjestu.
          </p>
        </div>
        <ul className="space-y-4">
          {[
            ['folder', 'Smjer → semestar → kolegij', 'Pregledna organizacija materijala'],
            ['star', 'Ocjene i komentari', 'Prosječna ocjena pokazuje koja skripta vrijedi'],
            ['heart', 'Omiljene skripte', 'Spremite materijale na jedan popis'],
          ].map(([icon, t, d]) => (
            <li key={t} className="flex items-start gap-3">
              <span className="bg-primary/10 text-primary rounded-lg p-2">
                <Icon name={icon as 'folder'} />
              </span>
              <span>
                <span className="block font-semibold">{t}</span>
                <span className="text-base-content/60 text-sm">{d}</span>
              </span>
            </li>
          ))}
        </ul>
      </aside>

      <section className="flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-sm">
          <Link to="/" className="mb-8 block lg:hidden">
            <FesbLogo className="mb-4 h-10" />
            <Wordmark className="text-3xl" />
          </Link>
          <h1 className="text-2xl font-extrabold">{title}</h1>
          <p className="text-base-content/70 mt-1 mb-6">{subtitle}</p>
          {children}
        </div>
      </section>
    </div>
  )
}

function useRedirectTarget() {
  const location = useLocation()
  return (location.state as { from?: string } | null)?.from || '/'
}

function GuestButton() {
  const { continueAsGuest } = useAuth()
  const navigate = useNavigate()
  const target = useRedirectTarget()
  return (
    <>
      <div className="divider text-base-content/50 text-sm">ili</div>
      <button
        type="button"
        className="btn btn-outline w-full"
        onClick={() => {
          continueAsGuest()
          navigate(target, { replace: true })
        }}
      >
        Nastavi kao gost
      </button>
      <p className="text-base-content/60 mt-2 text-center text-xs">Gosti mogu pregledavati i preuzimati skripte.</p>
    </>
  )
}

export function LoginPage() {
  const { user, login } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const target = useRedirectTarget()
  const location = useLocation()
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (user) return <Navigate to={target} replace />

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      const u = await login(identifier.trim(), password)
      toast.success(`Dobro došli, ${u.username}!`)
      navigate(target, { replace: true })
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthShell title="Prijava" subtitle="Prijavite se korisničkim imenom ili e-mail adresom.">
      <form onSubmit={submit} className="space-y-4" noValidate>
        {error && (
          <div role="alert" className="alert alert-error alert-soft text-sm">
            {error}
          </div>
        )}
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Korisničko ime ili e-mail</span>
          <input
            className="input w-full"
            autoComplete="username"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            required
            autoFocus
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Lozinka</span>
          <input
            className="input w-full"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </label>
        <button className="btn btn-primary w-full" disabled={busy || !identifier || !password}>
          {busy && <span className="loading loading-spinner loading-sm" />}
          Prijavi se
        </button>
      </form>
      <p className="mt-4 text-center text-sm">
        Nemate račun?{' '}
        <Link to="/registracija" state={location.state} className="link link-accent font-semibold">
          Registrirajte se
        </Link>
      </p>
      <GuestButton />
    </AuthShell>
  )
}

export function RegisterPage() {
  const { user, register } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const target = useRedirectTarget()
  const location = useLocation()
  const [form, setForm] = useState({ username: '', email: '', password: '', password2: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (user) return <Navigate to={target} replace />

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value })

  const validate = () => {
    if (!/^[a-zA-Z0-9._-]{3,30}$/.test(form.username)) return 'Korisničko ime mora imati 3–30 znakova (slova, brojevi, . _ -).'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) return 'Unesite ispravnu e-mail adresu.'
    if (form.password.length < 8) return 'Lozinka mora imati najmanje 8 znakova.'
    if (form.password !== form.password2) return 'Lozinke se ne podudaraju.'
    return ''
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const v = validate()
    if (v) return setError(v)
    setError('')
    setBusy(true)
    try {
      const u = await register(form.username.trim(), form.email.trim(), form.password)
      toast.success(`Račun je stvoren. Dobro došli, ${u.username}!`)
      navigate(target, { replace: true })
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthShell title="Registracija" subtitle="Stvorite račun za učitavanje, ocjenjivanje i komentiranje skripti.">
      <form onSubmit={submit} className="space-y-4" noValidate>
        {error && (
          <div role="alert" className="alert alert-error alert-soft text-sm">
            {error}
          </div>
        )}
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Korisničko ime</span>
          <input className="input w-full" autoComplete="username" value={form.username} onChange={set('username')} autoFocus />
          <span className="text-base-content/60 mt-1 block text-xs">Prikazuje se uz vaše skripte i komentare.</span>
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium">E-mail adresa</span>
          <input className="input w-full" type="email" autoComplete="email" value={form.email} onChange={set('email')} />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Lozinka</span>
          <input className="input w-full" type="password" autoComplete="new-password" value={form.password} onChange={set('password')} />
          <span className="text-base-content/60 mt-1 block text-xs">Najmanje 8 znakova.</span>
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Ponovite lozinku</span>
          <input className="input w-full" type="password" autoComplete="new-password" value={form.password2} onChange={set('password2')} />
        </label>
        <button className="btn btn-primary w-full" disabled={busy}>
          {busy && <span className="loading loading-spinner loading-sm" />}
          Stvori račun
        </button>
      </form>
      <p className="mt-4 text-center text-sm">
        Već imate račun?{' '}
        <Link to="/prijava" state={location.state} className="link link-accent font-semibold">
          Prijavite se
        </Link>
      </p>
      <GuestButton />
    </AuthShell>
  )
}
