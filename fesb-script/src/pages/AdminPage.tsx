// Modul za administracijsko upravljanje (FZ-03, FZ-19, KZ-10)
import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { useAsync } from '../lib/useAsync'
import { formatDate, formatDateTime, formatRating } from '../lib/format'
import { Icon } from '../components/Icon'
import { ConfirmDialog, EmptyState, ErrorState, PageHeader, Pagination, Spinner } from '../components/ui'

type Pending = { title: string; body: string; run: () => Promise<void> } | null

function useConfirm() {
  const toast = useToast()
  const [pending, setPending] = useState<Pending>(null)
  const [busy, setBusy] = useState(false)
  const dialog = (
    <ConfirmDialog
      open={!!pending}
      title={pending?.title ?? ''}
      busy={busy}
      onClose={() => setPending(null)}
      onConfirm={async () => {
        setBusy(true)
        try {
          await pending!.run()
          setPending(null)
        } catch (e) {
          toast.error(e)
        } finally {
          setBusy(false)
        }
      }}
    >
      {pending?.body}
    </ConfirmDialog>
  )
  return { ask: setPending, dialog }
}

function ScriptsTab() {
  const toast = useToast()
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const r = useAsync(() => api.scripts({ search: query, page, pageSize: 20, sort: 'newest' }), [query, page])
  const { ask, dialog } = useConfirm()

  return (
    <div className="space-y-4">
      <form onSubmit={(e) => { e.preventDefault(); setPage(1); setQuery(search) }} className="join w-full max-w-md">
        <input className="input join-item w-full" placeholder="Pretraži skripte…" value={search} onChange={(e) => setSearch(e.target.value)} />
        <button className="btn btn-primary join-item">Traži</button>
      </form>
      {r.loading && !r.data ? <Spinner /> : r.error ? <ErrorState message={r.error} onRetry={r.reload} /> : r.data!.items.length === 0 ? <EmptyState title="Nema skripti" /> : (
        <div className="bg-base-100 border-base-300 rounded-box overflow-x-auto border">
          <table className="table">
            <thead>
              <tr><th>Naziv</th><th className="hidden md:table-cell">Kolegij</th><th>Autor</th><th className="hidden sm:table-cell">Datum</th><th className="hidden lg:table-cell">Ocjena</th><th className="hidden lg:table-cell">Preuz.</th><th /></tr>
            </thead>
            <tbody>
              {r.data!.items.map((s) => (
                <tr key={s.id}>
                  <td className="max-w-64"><Link to={`/skripte/${s.id}`} className="link-hover font-semibold">{s.title}</Link></td>
                  <td className="hidden text-sm md:table-cell">{s.course.name}<br /><span className="text-base-content/50 text-xs">{s.course.degree.name}, {s.course.semester}. sem.</span></td>
                  <td>{s.author.username}</td>
                  <td className="hidden sm:table-cell">{formatDate(s.uploadDate)}</td>
                  <td className="hidden lg:table-cell">{formatRating(s.avgRating)}</td>
                  <td className="hidden lg:table-cell">{s.downloads}</td>
                  <td className="text-right whitespace-nowrap">
                    <Link to={`/skripte/${s.id}/uredi`} className="btn btn-ghost btn-xs" aria-label="Uredi"><Icon name="edit" className="h-4 w-4" /></Link>
                    <button
                      className="btn btn-ghost btn-xs text-error"
                      aria-label="Obriši"
                      onClick={() => ask({
                        title: 'Obrisati skriptu?',
                        body: `„${s.title}” (autor: ${s.author.username}) bit će trajno obrisana zajedno s komentarima, ocjenama i datotekom.`,
                        run: async () => { await api.deleteScript(s.id); toast.success('Skripta je obrisana.'); r.reload() },
                      })}
                    >
                      <Icon name="trash" className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {r.data && <Pagination page={page} total={r.data.total} pageSize={20} onChange={setPage} />}
      {dialog}
    </div>
  )
}

function CommentsTab() {
  const toast = useToast()
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const r = useAsync(() => api.adminComments(query), [query])
  const { ask, dialog } = useConfirm()
  return (
    <div className="space-y-4">
      <form onSubmit={(e) => { e.preventDefault(); setQuery(search) }} className="join w-full max-w-md">
        <input className="input join-item w-full" placeholder="Pretraži komentare…" value={search} onChange={(e) => setSearch(e.target.value)} />
        <button className="btn btn-primary join-item">Traži</button>
      </form>
      {r.loading ? <Spinner /> : r.error ? <ErrorState message={r.error} onRetry={r.reload} /> : r.data!.length === 0 ? <EmptyState icon="comment" title="Nema komentara" /> : (
        <ul className="bg-base-100 border-base-300 rounded-box divide-base-200 divide-y border">
          {r.data!.map((c) => (
            <li key={c.id} className="flex gap-4 p-4">
              <div className="min-w-0 flex-1">
                <p className="text-sm">
                  <span className="font-semibold">{c.author.username}</span>
                  <span className="text-base-content/60"> · {formatDateTime(c.publishDate)} · uz </span>
                  <Link to={`/skripte/${c.script.id}`} className="link link-accent">{c.script.title}</Link>
                </p>
                <p className="mt-1 break-words whitespace-pre-line">{c.text}</p>
              </div>
              <button
                className="btn btn-ghost btn-sm text-error"
                onClick={() => ask({
                  title: 'Obrisati komentar?',
                  body: `Komentar korisnika ${c.author.username} bit će trajno obrisan.`,
                  run: async () => { await api.deleteComment(c.id); toast.success('Komentar je obrisan.'); r.setData(r.data!.filter((x) => x.id !== c.id)) },
                })}
              >
                <Icon name="trash" className="h-4 w-4" /> Obriši
              </button>
            </li>
          ))}
        </ul>
      )}
      {dialog}
    </div>
  )
}

function UsersTab() {
  const toast = useToast()
  const { user: me } = useAuth()
  const r = useAsync(() => api.adminUsers(), [])
  const { ask, dialog } = useConfirm()

  const toggleAdmin = async (id: number, admin: boolean) => {
    try {
      await api.setAdmin(id, admin)
      r.setData(r.data!.map((u) => (u.id === id ? { ...u, admin } : u)))
      toast.success(admin ? 'Korisnik je postao administrator.' : 'Administratorska uloga je uklonjena.')
    } catch (e) {
      toast.error(e)
    }
  }

  if (r.loading) return <Spinner />
  if (r.error) return <ErrorState message={r.error} onRetry={r.reload} />
  return (
    <div className="bg-base-100 border-base-300 rounded-box overflow-x-auto border">
      <table className="table">
        <thead><tr><th>Korisnik</th><th className="hidden sm:table-cell">Registriran</th><th>Skripte</th><th className="hidden sm:table-cell">Komentari</th><th>Administrator</th><th /></tr></thead>
        <tbody>
          {r.data!.map((u) => (
            <tr key={u.id}>
              <td><span className="font-semibold">{u.username}</span><br /><span className="text-base-content/60 text-xs">{u.email}</span></td>
              <td className="hidden sm:table-cell">{formatDate(u.createdAt)}</td>
              <td>{u.scriptCount}</td>
              <td className="hidden sm:table-cell">{u.commentCount}</td>
              <td>
                <input
                  type="checkbox"
                  className="toggle toggle-secondary toggle-sm"
                  checked={u.admin}
                  disabled={u.id === me?.id}
                  onChange={(e) => toggleAdmin(u.id, e.target.checked)}
                  aria-label={`Administrator: ${u.username}`}
                />
              </td>
              <td className="text-right">
                {u.id !== me?.id && (
                  <button
                    className="btn btn-ghost btn-xs text-error"
                    aria-label="Obriši korisnika"
                    onClick={() => ask({
                      title: 'Obrisati korisnika?',
                      body: `Račun „${u.username}” bit će trajno obrisan zajedno s ${u.scriptCount} skripti i ${u.commentCount} komentara.`,
                      run: async () => { await api.deleteUser(u.id); toast.success('Korisnik je obrisan.'); r.setData(r.data!.filter((x) => x.id !== u.id)) },
                    })}
                  >
                    <Icon name="trash" className="h-4 w-4" />
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {dialog}
    </div>
  )
}

function CatalogTab() {
  const toast = useToast()
  const r = useAsync(() => api.degrees(), [])
  const { ask, dialog } = useConfirm()
  const [degreeForm, setDegreeForm] = useState({ code: '', name: '' })
  const [courseForm, setCourseForm] = useState({ degreeCode: '', semester: '', name: '' })

  const addDegree = async (e: FormEvent) => {
    e.preventDefault()
    try {
      await api.addDegree(Number(degreeForm.code), degreeForm.name.trim())
      toast.success('Smjer je dodan.')
      setDegreeForm({ code: '', name: '' })
      r.reload()
    } catch (err) {
      toast.error(err)
    }
  }
  const addCourse = async (e: FormEvent) => {
    e.preventDefault()
    try {
      await api.addCourse(courseForm.name.trim(), Number(courseForm.semester), Number(courseForm.degreeCode))
      toast.success('Kolegij je dodan.')
      setCourseForm({ ...courseForm, name: '' })
      r.reload()
    } catch (err) {
      toast.error(err)
    }
  }

  if (r.loading && !r.data) return <Spinner />
  if (r.error) return <ErrorState message={r.error} onRetry={r.reload} />
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
      <div className="space-y-4">
        {r.data!.map((d) => (
          <div key={d.code} className="bg-base-100 border-base-300 rounded-box border p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-bold">{d.name} <span className="text-base-content/50 text-sm font-normal">(kod {d.code})</span></h3>
              <button className="btn btn-ghost btn-xs text-error" aria-label={`Obriši smjer ${d.name}`} onClick={() => ask({ title: 'Obrisati smjer?', body: `Smjer „${d.name}” i svi njegovi kolegiji bit će obrisani. Moguće samo ako nema skripti.`, run: async () => { await api.deleteDegree(d.code); toast.success('Smjer je obrisan.'); r.reload() } })}>
                <Icon name="trash" className="h-4 w-4" />
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {d.semesters.map((s) => (
                <div key={s.semester}>
                  <p className="text-accent text-xs font-bold uppercase">{s.semester}. semestar</p>
                  <ul>
                    {s.courses.map((c) => (
                      <li key={c.id} className="group flex items-center justify-between text-sm">
                        <span>{c.name} <span className="text-base-content/50">({c.scriptCount})</span></span>
                        <button className="btn btn-ghost btn-xs text-error opacity-50 group-hover:opacity-100" aria-label={`Obriši kolegij ${c.name}`} onClick={() => ask({ title: 'Obrisati kolegij?', body: `Kolegij „${c.name}” bit će obrisan. Moguće samo ako nema skripti.`, run: async () => { await api.deleteCourse(c.id); toast.success('Kolegij je obrisan.'); r.reload() } })}>
                          <Icon name="close" className="h-3.5 w-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      <aside className="space-y-4">
        <form onSubmit={addCourse} className="bg-base-100 border-base-300 rounded-box space-y-3 border p-5">
          <h3 className="font-bold">Novi kolegij</h3>
          <select className="select w-full" value={courseForm.degreeCode} onChange={(e) => setCourseForm({ ...courseForm, degreeCode: e.target.value })} required>
            <option value="">Smjer…</option>
            {r.data!.map((d) => <option key={d.code} value={d.code}>{d.name}</option>)}
          </select>
          <input type="number" min={1} max={12} className="input w-full" placeholder="Semestar (1–12)" value={courseForm.semester} onChange={(e) => setCourseForm({ ...courseForm, semester: e.target.value })} required />
          <input className="input w-full" placeholder="Naziv kolegija" value={courseForm.name} onChange={(e) => setCourseForm({ ...courseForm, name: e.target.value })} required />
          <button className="btn btn-primary btn-sm w-full"><Icon name="plus" className="h-4 w-4" />Dodaj kolegij</button>
        </form>
        <form onSubmit={addDegree} className="bg-base-100 border-base-300 rounded-box space-y-3 border p-5">
          <h3 className="font-bold">Novi studijski smjer</h3>
          <input type="number" min={1} className="input w-full" placeholder="Kod smjera (npr. 160)" value={degreeForm.code} onChange={(e) => setDegreeForm({ ...degreeForm, code: e.target.value })} required />
          <input className="input w-full" placeholder="Naziv smjera" value={degreeForm.name} onChange={(e) => setDegreeForm({ ...degreeForm, name: e.target.value })} required />
          <button className="btn btn-primary btn-sm w-full"><Icon name="plus" className="h-4 w-4" />Dodaj smjer</button>
        </form>
      </aside>
      {dialog}
    </div>
  )
}

const TABS = [
  ['skripte', 'Skripte'],
  ['komentari', 'Komentari'],
  ['korisnici', 'Korisnici'],
  ['kolegiji', 'Smjerovi i kolegiji'],
] as const

export default function AdminPage() {
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') ?? 'skripte'
  const stats = useAsync(() => api.adminStats(), [])

  return (
    <div className="space-y-6">
      <PageHeader title="Administracija" subtitle="Moderiranje skripti i komentara, korisnici i katalog kolegija." />
      {stats.data && (
        <div className="stats stats-vertical sm:stats-horizontal bg-base-100 border-base-300 w-full border">
          {[
            ['Korisnici', stats.data.users],
            ['Skripte', stats.data.scripts],
            ['Komentari', stats.data.comments],
            ['Ocjene', stats.data.ratings],
            ['Preuzimanja', stats.data.downloads],
          ].map(([l, v]) => (
            <div key={l} className="stat py-3">
              <div className="stat-title">{l}</div>
              <div className="stat-value text-2xl">{v}</div>
            </div>
          ))}
        </div>
      )}
      <div role="tablist" className="tabs tabs-border">
        {TABS.map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={`tab ${tab === k ? 'tab-active font-semibold' : ''}`} onClick={() => setParams({ tab: k })}>
            {l}
          </button>
        ))}
      </div>
      {tab === 'skripte' && <ScriptsTab />}
      {tab === 'komentari' && <CommentsTab />}
      {tab === 'korisnici' && <UsersTab />}
      {tab === 'kolegiji' && <CatalogTab />}
    </div>
  )
}
