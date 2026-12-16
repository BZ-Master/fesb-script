// Pregled, pretraživanje, filtriranje i sortiranje skripti (FZ-09 – FZ-12)
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { useAsync } from '../lib/useAsync'
import { plural } from '../lib/format'
import ScriptCard from '../components/ScriptCard'
import CoursePicker from '../components/CoursePicker'
import { Icon } from '../components/Icon'
import { EmptyState, ErrorState, PageHeader, Pagination, Spinner } from '../components/ui'

const SORT_OPTIONS = [
  ['newest', 'Najnovije'],
  ['oldest', 'Najstarije'],
  ['title_asc', 'Naziv (A–Ž)'],
  ['title_desc', 'Naziv (Ž–A)'],
  ['rating', 'Najbolje ocijenjene'],
  ['downloads', 'Najviše preuzimanja'],
] as const

export default function ScriptsPage() {
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  const degree = params.get('degree') ?? ''
  const semester = params.get('semester') ?? ''
  const course = params.get('course') ?? ''
  const search = params.get('search') ?? ''
  const sort = params.get('sort') ?? 'newest'
  const page = Number(params.get('page')) || 1

  const [searchInput, setSearchInput] = useState(search)
  useEffect(() => setSearchInput(search), [search])

  const degrees = useAsync(() => api.degrees(), [])
  const results = useAsync(
    () => api.scripts({ degree, semester, course, search, sort, page, pageSize: 12 }),
    [degree, semester, course, search, sort, page, user?.id],
  )

  const update = (patch: Record<string, string>) => {
    const next = new URLSearchParams(params)
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v)
      else next.delete(k)
    }
    if (!('page' in patch)) next.delete('page')
    setParams(next)
  }

  const onSearch = (e: FormEvent) => {
    e.preventDefault()
    update({ search: searchInput.trim() })
  }

  const d = degrees.data?.find((x) => String(x.code) === degree)
  const c = d?.semesters.flatMap((s) => s.courses).find((x) => String(x.id) === course)
  const hasFilters = !!(degree || semester || course || search)

  return (
    <div>
      <PageHeader
        title={c ? c.name : 'Sve skripte'}
        subtitle={
          <span className="breadcrumbs p-0 text-sm">
            <ul>
              <li><button className="link-hover" onClick={() => update({ degree: '', semester: '', course: '' })}>Svi smjerovi</button></li>
              {d && <li><button className="link-hover" onClick={() => update({ semester: '', course: '' })}>{d.name}</button></li>}
              {semester && <li><button className="link-hover" onClick={() => update({ course: '' })}>{semester}. semestar</button></li>}
              {c && <li>{c.name}</li>}
            </ul>
          </span>
        }
        actions={
          user && (
            <Link to="/skripte/nova" className="btn btn-primary">
              <Icon name="upload" className="h-4 w-4" />
              Učitaj skriptu
            </Link>
          )
        }
      />

      <div className="grid gap-6 lg:grid-cols-[17rem_1fr]">
        <aside className="bg-base-100 border-base-300 rounded-box h-fit space-y-5 border p-5 lg:sticky lg:top-20">
          <form onSubmit={onSearch} role="search">
            <span className="mb-1 block text-sm font-medium">Pretraga</span>
            <div className="join w-full">
              <input
                type="search"
                className="input join-item w-full"
                placeholder="Naziv ili opis…"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                aria-label="Pretraži po nazivu ili opisu"
              />
              <button className="btn btn-primary join-item" aria-label="Traži">
                <Icon name="search" className="h-4 w-4" />
              </button>
            </div>
          </form>

          {degrees.data && (
            <CoursePicker
              degrees={degrees.data}
              value={{ degree, semester, course }}
              onChange={(v) => update({ degree: v.degree, semester: v.semester, course: v.course })}
            />
          )}

          <label className="block">
            <span className="mb-1 block text-sm font-medium">Sortiraj po</span>
            <select className="select w-full" value={sort} onChange={(e) => update({ sort: e.target.value })}>
              {SORT_OPTIONS.map(([v, l]) => (
                <option key={v} value={v}>{l}</option>
              ))}
            </select>
          </label>

          {hasFilters && (
            <button className="btn btn-ghost btn-sm w-full" onClick={() => setParams(sort !== 'newest' ? { sort } : {})}>
              <Icon name="close" className="h-4 w-4" />
              Poništi filtre
            </button>
          )}
        </aside>

        <section aria-live="polite">
          {results.loading && !results.data ? (
            <Spinner />
          ) : results.error ? (
            <ErrorState message={results.error} onRetry={results.reload} />
          ) : results.data!.total === 0 ? (
            <EmptyState icon="search" title="Nema skripti za odabrane kriterije">
              {hasFilters ? 'Pokušajte s drugim pojmom ili uklonite neki filtar.' : 'Još nitko nije učitao skriptu.'}
            </EmptyState>
          ) : (
            <>
              <p className="text-base-content/70 mb-3 text-sm">
                {results.data!.total} {plural(results.data!.total, 'skripta', 'skripte', 'skripti')}
                {search && <> za „<strong>{search}</strong>”</>}
              </p>
              <div className={`grid gap-4 md:grid-cols-2 ${results.loading ? 'opacity-60' : ''}`}>
                {results.data!.items.map((s) => <ScriptCard key={s.id} script={s} />)}
              </div>
              <Pagination
                page={results.data!.page}
                total={results.data!.total}
                pageSize={results.data!.pageSize}
                onChange={(p) => {
                  update({ page: String(p) })
                  window.scrollTo({ top: 0, behavior: 'smooth' })
                }}
              />
            </>
          )}
        </section>
      </div>
    </div>
  )
}
