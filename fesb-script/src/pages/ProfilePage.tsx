// Korisnički profil: osobni podaci, vlastite skripte i omiljene skripte (FZ-13)
import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { useAsync } from '../lib/useAsync'
import { formatDate, plural } from '../lib/format'
import ScriptCard from '../components/ScriptCard'
import { EmptyState, ErrorState, Spinner } from '../components/ui'

function MyScripts({ userId }: { userId: number }) {
  const r = useAsync(() => api.scripts({ author: userId, pageSize: 50 }), [userId])
  if (r.loading) return <Spinner />
  if (r.error) return <ErrorState message={r.error} onRetry={r.reload} />
  if (r.data!.items.length === 0)
    return (
      <EmptyState icon="upload" title="Još niste učitali nijednu skriptu">
        <Link to="/skripte/nova" className="btn btn-primary btn-sm mt-2">Učitaj prvu skriptu</Link>
      </EmptyState>
    )
  return <div className="grid gap-4 md:grid-cols-2">{r.data!.items.map((s) => <ScriptCard key={s.id} script={s} />)}</div>
}

function Favorites() {
  const r = useAsync(() => api.favorites(), [])
  if (r.loading) return <Spinner />
  if (r.error) return <ErrorState message={r.error} onRetry={r.reload} />
  if (r.data!.length === 0)
    return (
      <EmptyState icon="heart" title="Nemate omiljenih skripti">
        Otvorite skriptu i kliknite „Dodaj u omiljene”. <Link to="/skripte" className="link">Pregledaj skripte</Link>
      </EmptyState>
    )
  return <div className="grid gap-4 md:grid-cols-2">{r.data!.map((s) => <ScriptCard key={s.id} script={s} />)}</div>
}

function PasswordForm() {
  const toast = useToast()
  const [cur, setCur] = useState('')
  const [next, setNext] = useState('')
  const [next2, setNext2] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (next.length < 8) return toast.error('Nova lozinka mora imati najmanje 8 znakova.')
    if (next !== next2) return toast.error('Nove lozinke se ne podudaraju.')
    setBusy(true)
    try {
      await api.changePassword(cur, next)
      toast.success('Lozinka je promijenjena.')
      setCur(''); setNext(''); setNext2('')
    } catch (err) {
      toast.error(err)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="bg-base-100 border-base-300 rounded-box max-w-md space-y-4 border p-6">
      <h3 className="font-bold">Promjena lozinke</h3>
      {[
        ['Trenutna lozinka', cur, setCur, 'current-password'],
        ['Nova lozinka', next, setNext, 'new-password'],
        ['Ponovite novu lozinku', next2, setNext2, 'new-password'],
      ].map(([label, val, set, ac]) => (
        <label key={label as string} className="block">
          <span className="mb-1 block text-sm font-medium">{label as string}</span>
          <input
            type="password"
            className="input w-full"
            autoComplete={ac as string}
            value={val as string}
            onChange={(e) => (set as (v: string) => void)(e.target.value)}
          />
        </label>
      ))}
      <button className="btn btn-primary" disabled={busy || !cur || !next}>Spremi lozinku</button>
    </form>
  )
}

const TABS = [
  ['skripte', 'Moje skripte'],
  ['favoriti', 'Omiljene skripte'],
  ['postavke', 'Postavke'],
] as const

export default function ProfilePage() {
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') ?? 'skripte'
  const profile = useAsync(() => api.profile(), [])

  const p = profile.data
  return (
    <div className="space-y-6">
      <section className="bg-base-100 border-base-300 rounded-box flex flex-col gap-6 border p-6 sm:flex-row sm:items-center">
        <span className="bg-neutral text-neutral-content grid h-20 w-20 shrink-0 place-items-center rounded-full text-3xl font-extrabold uppercase">
          {user!.username[0]}
        </span>
        <div className="flex-1">
          <h1 className="text-2xl font-extrabold">{user!.username}</h1>
          <p className="text-base-content/70">{user!.email}</p>
          <p className="text-base-content/60 mt-1 text-sm">
            {user!.admin ? <span className="badge badge-primary badge-sm mr-2">Administrator</span> : <span className="badge badge-ghost badge-sm mr-2">Registrirani korisnik</span>}
            {p && <>član od {formatDate(p.createdAt)}</>}
          </p>
        </div>
        {p && (
          <dl className="grid grid-cols-3 gap-4 text-center">
            {[
              [plural(p.stats.scripts, 'skripta', 'skripte', 'skripti'), p.stats.scripts],
              [plural(p.stats.downloads, 'preuzimanje', 'preuzimanja', 'preuzimanja'), p.stats.downloads],
              [plural(p.stats.comments, 'komentar', 'komentara', 'komentara'), p.stats.comments],
            ].map(([l, v], i) => (
              <div key={i}>
                <dd className="text-2xl font-extrabold">{v}</dd>
                <dt className="text-base-content/60 text-xs">{l}</dt>
              </div>
            ))}
          </dl>
        )}
      </section>

      <div role="tablist" className="tabs tabs-border">
        {TABS.map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={`tab ${tab === k ? 'tab-active font-semibold' : ''}`} onClick={() => setParams({ tab: k })}>
            {l}
          </button>
        ))}
      </div>

      {tab === 'skripte' && <MyScripts userId={user!.id} />}
      {tab === 'favoriti' && <Favorites />}
      {tab === 'postavke' && <PasswordForm />}
    </div>
  )
}
