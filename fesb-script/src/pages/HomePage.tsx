import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { useAsync } from '../lib/useAsync'
import { plural } from '../lib/format'
import ScriptCard from '../components/ScriptCard'
import { Icon } from '../components/Icon'
import { EmptyState, ErrorState, Spinner } from '../components/ui'
import type { Degree } from '../api/types'

/** Pregled hijerarhije smjer → semestar → kolegij (FZ-10, NZ-08). */
function CatalogBrowser({ degrees }: { degrees: Degree[] }) {
  const [open, setOpen] = useState<number | null>(degrees[0]?.code ?? null)
  return (
    <div className="space-y-3">
      {degrees.map((d) => {
        const isOpen = open === d.code
        return (
          <div key={d.code} className="bg-base-100 border-base-300 rounded-box border">
            <button
              className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left"
              onClick={() => setOpen(isOpen ? null : d.code)}
              aria-expanded={isOpen}
            >
              <span>
                <span className="block font-bold">{d.name}</span>
                <span className="text-base-content/60 text-sm">
                  {d.semesters.length} {plural(d.semesters.length, 'semestar', 'semestra', 'semestara')} · {d.scriptCount}{' '}
                  {plural(d.scriptCount, 'skripta', 'skripte', 'skripti')}
                </span>
              </span>
              <Icon name="chevron" className={`h-5 w-5 shrink-0 transition-transform ${isOpen ? 'rotate-90' : ''}`} />
            </button>
            {isOpen && (
              <div className="border-base-200 grid gap-4 border-t px-5 py-4 sm:grid-cols-2 lg:grid-cols-3">
                {d.semesters.map((s) => (
                  <div key={s.semester}>
                    <Link
                      to={`/skripte?degree=${d.code}&semester=${s.semester}`}
                      className="text-accent mb-1 inline-block text-sm font-bold tracking-wide uppercase hover:underline"
                    >
                      {s.semester}. semestar
                    </Link>
                    <ul className="space-y-0.5">
                      {s.courses.map((c) => (
                        <li key={c.id}>
                          <Link
                            to={`/skripte?degree=${d.code}&semester=${s.semester}&course=${c.id}`}
                            className="hover:bg-base-200 flex items-center justify-between rounded px-2 py-1 text-sm"
                          >
                            <span>{c.name}</span>
                            {c.scriptCount > 0 && <span className="badge badge-sm badge-ghost">{c.scriptCount}</span>}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

export default function HomePage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const degrees = useAsync(() => api.degrees(), [])
  const newest = useAsync(() => api.scripts({ sort: 'newest', pageSize: 6 }), [user?.id])
  const popular = useAsync(() => api.scripts({ sort: 'downloads', pageSize: 3 }), [user?.id])

  const onSearch = (e: FormEvent) => {
    e.preventDefault()
    navigate(`/skripte${search.trim() ? `?search=${encodeURIComponent(search.trim())}` : ''}`)
  }

  return (
    <div className="space-y-10">
      {/* Uvod i pretraga */}
      <section className="bg-primary text-primary-content rounded-box relative overflow-hidden px-6 py-10 sm:px-10">
        <div className="bg-secondary/20 pointer-events-none absolute -top-16 -right-16 h-64 w-64 rounded-full blur-3xl" />
        <p className="text-secondary text-xs font-bold tracking-[0.2em] uppercase">
          {user ? `Dobro došli, ${user.username}` : 'Pregledavate kao gost'}
        </p>
        <h1 className="mt-2 max-w-2xl text-3xl leading-tight font-extrabold sm:text-4xl">
          Pronađi skriptu za sljedeći kolokvij
        </h1>
        <p className="text-primary-content/80 mt-2 max-w-xl">
          Skripte, riješeni kolokviji i zbirke zadataka koje dijele studenti FESB-a.
        </p>
        <form onSubmit={onSearch} className="mt-6 flex max-w-xl gap-2" role="search">
          <label className="input text-base-content w-full">
            <Icon name="search" className="h-4 w-4 opacity-60" />
            <input
              type="search"
              placeholder="Naziv skripte, kolegij ili pojam…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Pretraži skripte"
            />
          </label>
          <button className="btn btn-secondary">Traži</button>
        </form>
        {!user && (
          <p className="text-primary-content/80 mt-4 text-sm">
            <Link to="/prijava" className="text-secondary font-semibold underline">Prijavite se</Link> kako biste učitavali,
            ocjenjivali i komentirali skripte.
          </p>
        )}
      </section>

      <div className="grid gap-10 lg:grid-cols-[1fr_22rem]">
        <section>
          <div className="mb-4 flex items-end justify-between">
            <h2 className="text-xl font-bold">Najnovije skripte</h2>
            <Link to="/skripte" className="link link-accent text-sm font-semibold">Sve skripte →</Link>
          </div>
          {newest.loading ? (
            <Spinner />
          ) : newest.error ? (
            <ErrorState message={newest.error} onRetry={newest.reload} />
          ) : newest.data!.items.length === 0 ? (
            <EmptyState title="Još nema skripti">
              {user ? <Link to="/skripte/nova" className="link">Učitajte prvu skriptu</Link> : 'Budite prvi koji će podijeliti materijal.'}
            </EmptyState>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {newest.data!.items.map((s) => <ScriptCard key={s.id} script={s} />)}
            </div>
          )}
        </section>

        <aside className="space-y-4">
          <h2 className="text-xl font-bold">Najpreuzimanije</h2>
          {popular.data?.items.map((s, i) => (
            <Link key={s.id} to={`/skripte/${s.id}`} className="bg-base-100 border-base-300 rounded-box flex gap-3 border p-4 hover:shadow-sm">
              <span className="text-secondary text-2xl font-extrabold">{i + 1}</span>
              <span className="min-w-0">
                <span className="block truncate font-semibold">{s.title}</span>
                <span className="text-base-content/60 text-sm">
                  {s.course.name} · {s.downloads} {plural(s.downloads, 'preuzimanje', 'preuzimanja', 'preuzimanja')}
                </span>
              </span>
            </Link>
          ))}
          {user && (
            <Link to="/skripte/nova" className="btn btn-primary w-full">
              <Icon name="upload" className="h-4 w-4" />
              Podijeli svoju skriptu
            </Link>
          )}
        </aside>
      </div>

      <section>
        <h2 className="mb-1 text-xl font-bold">Pregled po smjerovima</h2>
        <p className="text-base-content/70 mb-4 text-sm">Odaberite studijski smjer, semestar i kolegij.</p>
        {degrees.loading ? <Spinner /> : degrees.error ? <ErrorState message={degrees.error} onRetry={degrees.reload} /> : <CatalogBrowser degrees={degrees.data!} />}
      </section>
    </div>
  )
}
