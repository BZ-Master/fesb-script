import { useCallback, useEffect, useMemo, useState } from 'react'
import Navbar, { type View } from '../components/Navbar'
import ScriptCard from '../components/ScriptCard'
import AuthModal, { type AuthMode } from '../components/AuthModal'
import ScriptFormModal from '../components/ScriptFormModal'
import HierarchyTree from '../components/HierarchyTree'
import ProfileView from '../components/ProfileView'
import CourseSelect, { EMPTY_SELECTION, type Selection } from '../components/CourseSelect'
import { useAuth } from '../context/AuthContext'
import { canModify, useScripts } from '../context/ScriptsContext'
import { courseLabel, findCourse } from '../data/programs'
import type { Script, SortKey } from '../types'

const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: 'date-desc', label: 'Datum: najnovije prvo' },
  { value: 'date-asc', label: 'Datum: najstarije prvo' },
  { value: 'title-asc', label: 'Naziv: A → Ž' },
  { value: 'title-desc', label: 'Naziv: Ž → A' },
]

function App() {
  const { user, role, loading: authLoading, logout } = useAuth()
  const { scripts, loading: scriptsLoading, loadError, deleteScript, downloadScript } = useScripts()

  const [view, setView] = useState<View>('browse')
  const [selection, setSelection] = useState<Selection>(EMPTY_SELECTION)
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<SortKey>('date-desc')

  const [authMode, setAuthMode] = useState<AuthMode | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Script | null>(null)
  const [deleting, setDeleting] = useState<Script | null>(null)
  const [toast, setToast] = useState<{ text: string; type: 'success' | 'error' } | null>(null)

  const notify = useCallback((text: string, type: 'success' | 'error' = 'success') => setToast({ text, type }), [])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 3500)
    return () => clearTimeout(t)
  }, [toast])

  // Guests have no profile.
  const effectiveView: View = view === 'profile' && user ? 'profile' : 'browse'

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    const filtered = scripts.filter((s) => {
      if (selection.courseId && s.courseId !== selection.courseId) return false
      if (!selection.courseId && selection.semester && !s.courseId.startsWith(`${selection.programId}-s${selection.semester}-`))
        return false
      if (!selection.courseId && !selection.semester && selection.programId && !s.courseId.startsWith(`${selection.programId}-`))
        return false
      if (q && !s.title.toLowerCase().includes(q) && !s.description.toLowerCase().includes(q)) return false
      return true
    })
    return [...filtered].sort((a, b) => {
      switch (sort) {
        case 'date-asc':
          return a.createdAt.localeCompare(b.createdAt)
        case 'title-asc':
          return a.title.localeCompare(b.title, 'hr')
        case 'title-desc':
          return b.title.localeCompare(a.title, 'hr')
        default:
          return b.createdAt.localeCompare(a.createdAt)
      }
    })
  }, [scripts, selection, query, sort])

  const ownScripts = useMemo(() => (user ? scripts.filter((s) => s.authorId === user.id) : []), [scripts, user])

  const hasFilters = !!(selection.programId || query.trim())
  const resetFilters = () => {
    setSelection(EMPTY_SELECTION)
    setQuery('')
  }

  const breadcrumb = useMemo(() => {
    if (selection.courseId) return courseLabel(selection.courseId)
    const found = selection.programId ? findCourse(`${selection.programId}-s${selection.semester || 1}-c1`) : undefined
    if (!found) return null
    return selection.semester ? `${found.program.name} · ${selection.semester}. semestar` : found.program.name
  }, [selection])

  const openUpload = () => (user ? setFormOpen(true) : setAuthMode('login'))

  const confirmDelete = async () => {
    if (!deleting) return
    try {
      await deleteScript(deleting.id)
      notify('Skripta i svi povezani podaci su obrisani.')
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Brisanje nije uspjelo.', 'error')
    }
    setDeleting(null)
  }

  const handleDownload = async (s: Script) => {
    try {
      await downloadScript(s)
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Preuzimanje nije uspjelo.', 'error')
    }
  }

  const handleLogout = async () => {
    await logout()
    setView('browse')
    notify('Odjavljeni ste.')
  }

  const renderCard = (s: Script) => (
    <ScriptCard
      key={s.id}
      script={s}
      canEdit={canModify(user, s)}
      onDownload={handleDownload}
      onEdit={setEditing}
      onDelete={setDeleting}
    />
  )

  if (authLoading) {
    return (
      <div className="min-h-screen grid place-items-center bg-base-200">
        <span className="loading loading-spinner loading-lg" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-base-200">
      <Navbar
        view={effectiveView}
        onNavigate={setView}
        onLogin={() => setAuthMode('login')}
        onRegister={() => setAuthMode('register')}
        onUpload={openUpload}
      />

      <main className="mx-auto max-w-7xl p-4 lg:p-6">
        {loadError && (
          <div role="alert" className="alert alert-error alert-soft mb-4">
            {loadError}
          </div>
        )}

        {effectiveView === 'profile' && user ? (
          <ProfileView user={user} scripts={ownScripts} renderCard={renderCard} onUpload={openUpload} onLogout={handleLogout} />
        ) : (
          <>
            <header className="mb-4">
              <h1 className="text-2xl font-bold">Studentske skripte</h1>
              <p className="text-sm opacity-70">
                {role === 'guest' && 'Pregledavate kao gost. Skripte možete preuzimati, a za učitavanje se prijavite.'}
                {role === 'user' && 'Možete učitavati te uređivati i brisati vlastite skripte.'}
                {role === 'admin' && 'Kao administrator možete uređivati i brisati sve skripte.'}
              </p>
            </header>

            <div className="grid gap-6 lg:grid-cols-[18rem_minmax(0,1fr)]">
              <aside className="hidden lg:block min-w-0">
                <div className="sticky top-20">
                  <HierarchyTree scripts={scripts} value={selection} onChange={setSelection} />
                </div>
              </aside>

              <section className="min-w-0">
                <div className="card bg-base-100 border border-base-300 mb-4">
                  <div className="card-body gap-3 p-4">
                    <div className="flex flex-col gap-2 md:flex-row">
                      <input
                        type="search"
                        className="input input-bordered w-full md:flex-1"
                        placeholder="Pretraži po nazivu ili opisu…"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                      />
                      <select
                        className="select select-bordered w-full md:w-60"
                        aria-label="Sortiranje"
                        value={sort}
                        onChange={(e) => setSort(e.target.value as SortKey)}
                      >
                        {SORT_OPTIONS.map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <CourseSelect value={selection} onChange={setSelection} withAll />

                    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                      <div className="breadcrumbs py-0 min-w-0">
                        <ul>
                          <li>Svi smjerovi</li>
                          {breadcrumb && <li className="font-medium">{breadcrumb}</li>}
                        </ul>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="opacity-70">Rezultata: {results.length}</span>
                        {hasFilters && (
                          <button className="btn btn-xs btn-ghost" onClick={resetFilters}>
                            Očisti filtre
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {scriptsLoading ? (
                  <div className="flex justify-center p-10">
                    <span className="loading loading-spinner loading-lg" />
                  </div>
                ) : results.length === 0 ? (
                  <div className="card bg-base-100 border border-base-300">
                    <div className="card-body items-center text-center">
                      <h2 className="card-title">Nema skripti</h2>
                      <p className="opacity-70">
                        {hasFilters ? 'Nijedna skripta ne odgovara odabranim filterima.' : 'Još nema učitanih skripti.'}
                      </p>
                      {user && (
                        <button className="btn btn-primary btn-sm" onClick={openUpload}>
                          Učitaj skriptu
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{results.map(renderCard)}</div>
                )}
              </section>
            </div>
          </>
        )}
      </main>

      {authMode && (
        <AuthModal mode={authMode} onModeChange={setAuthMode} onClose={() => setAuthMode(null)} onSuccess={notify} />
      )}

      {formOpen && (
        <ScriptFormModal defaultCourseId={selection.courseId} onClose={() => setFormOpen(false)} onSaved={notify} />
      )}

      {editing && <ScriptFormModal script={editing} onClose={() => setEditing(null)} onSaved={notify} />}

      {deleting && (
        <div className="modal modal-open" role="dialog" aria-modal="true">
          <div className="modal-box">
            <h3 className="font-bold text-lg">Obrisati skriptu?</h3>
            <p className="py-3">
              Skripta <strong>{deleting.title}</strong> bit će trajno obrisana zajedno sa svim komentarima i ostalim
              podacima vezanima uz nju. Ova radnja se ne može poništiti.
            </p>
            <div className="modal-action">
              <button className="btn btn-ghost" onClick={() => setDeleting(null)}>
                Odustani
              </button>
              <button className="btn btn-error" onClick={confirmDelete}>
                Obriši
              </button>
            </div>
          </div>
          <div className="modal-backdrop" onClick={() => setDeleting(null)} />
        </div>
      )}

      {toast && (
        <div className="toast toast-end z-50">
          <div className={`alert ${toast.type === 'success' ? 'alert-success' : 'alert-error'}`}>
            <span>{toast.text}</span>
          </div>
        </div>
      )}
    </div>
  )
}

export default App
