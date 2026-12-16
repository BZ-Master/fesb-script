// Detalji skripte (FZ-07), preuzimanje (FZ-06, FZ-08), favoriti (FZ-13), ocjene (FZ-14–16), komentari (FZ-17–19)
import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../api/client'
import type { Comment, Script } from '../api/types'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { useAsync } from '../lib/useAsync'
import { formatDate, formatDateTime, formatRating, formatSize, plural } from '../lib/format'
import { Icon } from '../components/Icon'
import { StarInput, StarsDisplay } from '../components/StarRating'
import { FormatBadge } from '../components/ScriptCard'
import { ConfirmDialog, EmptyState, ErrorState, Spinner } from '../components/ui'

function LoginHint({ children }: { children: string }) {
  return (
    <p className="bg-base-200 rounded-box p-4 text-sm">
      <Link to="/prijava" className="link link-accent font-semibold">Prijavite se</Link> {children}
    </p>
  )
}

function RatingPanel({ script, onChange }: { script: Script; onChange: (patch: Partial<Script>) => void }) {
  const { user } = useAuth()
  const toast = useToast()
  const [busy, setBusy] = useState(false)

  const rate = async (value: number) => {
    setBusy(true)
    try {
      const r = await api.rate(script.id, value)
      onChange(r)
      toast.success(script.myRating ? 'Ocjena je izmijenjena.' : 'Hvala na ocjeni!')
    } catch (e) {
      toast.error(e)
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    setBusy(true)
    try {
      onChange(await api.unrate(script.id))
      toast.info('Ocjena je uklonjena.')
    } catch (e) {
      toast.error(e)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="bg-base-100 border-base-300 rounded-box border p-5" aria-labelledby="ocjene">
      <h2 id="ocjene" className="mb-3 font-bold">Ocjena</h2>
      <div className="flex items-center gap-4">
        <span className="text-4xl font-extrabold">{formatRating(script.avgRating)}</span>
        <div>
          <StarsDisplay value={script.avgRating} size="h-5 w-5" />
          <p className="text-base-content/60 text-sm">
            {script.ratingCount === 0
              ? 'Još nema ocjena'
              : `${script.ratingCount} ${plural(script.ratingCount, 'ocjena', 'ocjene', 'ocjena')}`}
          </p>
        </div>
      </div>
      <div className="border-base-200 mt-4 border-t pt-4">
        {user ? (
          <>
            <p className="mb-2 text-sm font-medium">{script.myRating ? 'Vaša ocjena (kliknite za izmjenu)' : 'Ocijenite skriptu'}</p>
            <StarInput value={script.myRating ?? null} onChange={rate} disabled={busy} />
            {script.myRating && (
              <button className="btn btn-ghost btn-xs mt-2" onClick={remove} disabled={busy}>
                Ukloni moju ocjenu
              </button>
            )}
          </>
        ) : (
          <LoginHint>kako biste ocijenili skriptu.</LoginHint>
        )}
      </div>
    </section>
  )
}

function CommentItem({ c, onChanged, onDeleted }: { c: Comment; onChanged: (c: Comment) => void; onDeleted: (id: number) => void }) {
  const toast = useToast()
  const { user } = useAuth()
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState(c.text)
  const [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState(false)

  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (!text.trim()) return toast.error('Komentar ne može biti prazan.')
    setBusy(true)
    try {
      onChanged(await api.editComment(c.id, text.trim()))
      setEditing(false)
      toast.success('Komentar je izmijenjen.')
    } catch (err) {
      toast.error(err)
    } finally {
      setBusy(false)
    }
  }

  const del = async () => {
    setBusy(true)
    try {
      await api.deleteComment(c.id)
      onDeleted(c.id)
      toast.success('Komentar je obrisan.')
    } catch (err) {
      toast.error(err)
      setBusy(false)
    }
  }

  return (
    <li className="border-base-200 flex gap-3 border-b py-4 last:border-0">
      <span className="bg-base-200 grid h-9 w-9 shrink-0 place-items-center rounded-full text-sm font-bold uppercase">
        {c.author.username[0]}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2 text-sm">
          <span className="font-semibold">{c.author.username}</span>
          <span className="text-base-content/60">{formatDateTime(c.publishDate)}</span>
          {c.editDate && <span className="text-base-content/50 text-xs italic">(uređeno {formatDateTime(c.editDate)})</span>}
        </div>
        {editing ? (
          <form onSubmit={save} className="mt-2 space-y-2">
            <textarea className="textarea w-full" rows={3} value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} autoFocus />
            <div className="flex gap-2">
              <button className="btn btn-primary btn-sm" disabled={busy}>Spremi</button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setEditing(false); setText(c.text) }}>
                Odustani
              </button>
            </div>
          </form>
        ) : (
          <p className="mt-1 break-words whitespace-pre-line">{c.text}</p>
        )}
        {!editing && (c.canEdit || c.canDelete) && (
          <div className="mt-1 flex gap-1">
            {c.canEdit && (
              <button className="btn btn-ghost btn-xs" onClick={() => setEditing(true)}>
                <Icon name="edit" className="h-3.5 w-3.5" /> Uredi
              </button>
            )}
            {c.canDelete && (
              <button className="btn btn-ghost btn-xs text-error" onClick={() => setConfirm(true)}>
                <Icon name="trash" className="h-3.5 w-3.5" /> Obriši
                {user?.admin && !c.canEdit && ' (admin)'}
              </button>
            )}
          </div>
        )}
      </div>
      <ConfirmDialog open={confirm} title="Obrisati komentar?" busy={busy} onConfirm={del} onClose={() => setConfirm(false)}>
        Komentar će biti trajno obrisan.
      </ConfirmDialog>
    </li>
  )
}

function Comments({ scriptId, onCountChange }: { scriptId: number; onCountChange: (delta: number) => void }) {
  const { user } = useAuth()
  const toast = useToast()
  const comments = useAsync(() => api.comments(scriptId), [scriptId, user?.id])
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!text.trim()) return
    setBusy(true)
    try {
      const c = await api.addComment(scriptId, text.trim())
      comments.setData([c, ...(comments.data ?? [])])
      onCountChange(1)
      setText('')
      toast.success('Komentar je objavljen.')
    } catch (err) {
      toast.error(err)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="bg-base-100 border-base-300 rounded-box border p-5" aria-labelledby="komentari">
      <h2 id="komentari" className="mb-4 font-bold">
        Komentari {comments.data && <span className="text-base-content/50 font-normal">({comments.data.length})</span>}
      </h2>
      {user ? (
        <form onSubmit={submit} className="mb-2 space-y-2">
          <textarea
            className="textarea w-full"
            rows={3}
            placeholder="Napišite komentar…"
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={2000}
            aria-label="Novi komentar"
          />
          <div className="flex justify-end">
            <button className="btn btn-primary btn-sm" disabled={busy || !text.trim()}>
              {busy && <span className="loading loading-spinner loading-xs" />}
              Objavi komentar
            </button>
          </div>
        </form>
      ) : (
        <div className="mb-2"><LoginHint>kako biste komentirali.</LoginHint></div>
      )}
      {comments.loading ? (
        <Spinner />
      ) : comments.error ? (
        <ErrorState message={comments.error} onRetry={comments.reload} />
      ) : comments.data!.length === 0 ? (
        <p className="text-base-content/60 py-4 text-center text-sm">Još nema komentara.</p>
      ) : (
        <ul>
          {comments.data!.map((c) => (
            <CommentItem
              key={c.id}
              c={c}
              onChanged={(n) => comments.setData(comments.data!.map((x) => (x.id === n.id ? n : x)))}
              onDeleted={(id) => {
                comments.setData(comments.data!.filter((x) => x.id !== id))
                onCountChange(-1)
              }}
            />
          ))}
        </ul>
      )}
    </section>
  )
}

export default function ScriptDetailPage() {
  const id = Number(useParams().id)
  const { user } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const { data: script, error, loading, setData } = useAsync(() => api.script(id), [id, user?.id])
  const [favBusy, setFavBusy] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)

  if (loading) return <Spinner />
  if (error || !script)
    return (
      <EmptyState icon="file" title={error ?? 'Skripta nije pronađena'}>
        <Link to="/skripte" className="link">Natrag na sve skripte</Link>
      </EmptyState>
    )

  const patch = (p: Partial<Script>) => setData({ ...script, ...p })

  const toggleFavorite = async () => {
    setFavBusy(true)
    try {
      const r = script.isFavorite ? await api.removeFavorite(script.id) : await api.addFavorite(script.id)
      patch(r)
      toast.success(r.isFavorite ? 'Dodano u omiljene skripte.' : 'Uklonjeno iz omiljenih skripti.')
    } catch (e) {
      toast.error(e)
    } finally {
      setFavBusy(false)
    }
  }

  const onDownload = () => {
    // Brojač se povećava na poslužitelju; ovdje samo osvježavamo prikaz.
    setTimeout(() => patch({ downloads: script.downloads + 1 }), 300)
  }

  const onDelete = async () => {
    setDeleting(true)
    try {
      await api.deleteScript(script.id)
      toast.success('Skripta je obrisana zajedno sa svim komentarima i ocjenama.')
      navigate('/skripte', { replace: true })
    } catch (e) {
      toast.error(e)
      setDeleting(false)
    }
  }

  const c = script.course
  return (
    <div className="space-y-6">
      <nav className="breadcrumbs text-sm" aria-label="Putanja">
        <ul>
          <li><Link to="/skripte">Skripte</Link></li>
          <li><Link to={`/skripte?degree=${c.degree.code}`}>{c.degree.name}</Link></li>
          <li><Link to={`/skripte?degree=${c.degree.code}&semester=${c.semester}`}>{c.semester}. semestar</Link></li>
          <li><Link to={`/skripte?degree=${c.degree.code}&semester=${c.semester}&course=${c.id}`}>{c.name}</Link></li>
        </ul>
      </nav>

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem] lg:grid-rows-[auto_1fr] lg:items-start">
        <div className="space-y-6">
          <article className="bg-base-100 border-base-300 rounded-box border p-6">
            <div className="flex flex-wrap items-center gap-2">
              <FormatBadge format={script.file?.format} />
              <span className="badge badge-ghost">{c.name}</span>
            </div>
            <h1 className="mt-3 text-2xl leading-tight font-extrabold sm:text-3xl">{script.title}</h1>
            <p className="text-base-content/70 mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
              <span className="flex items-center gap-1"><Icon name="user" className="h-4 w-4" />{script.author.username}</span>
              <span className="flex items-center gap-1"><Icon name="calendar" className="h-4 w-4" />{formatDate(script.uploadDate)}</span>
              <span className="flex items-center gap-1">
                <Icon name="download" className="h-4 w-4" />
                {script.downloads} {plural(script.downloads, 'preuzimanje', 'preuzimanja', 'preuzimanja')}
              </span>
            </p>
            <h2 className="mt-6 mb-1 text-sm font-bold tracking-wide uppercase opacity-60">Opis</h2>
            <p className="leading-relaxed whitespace-pre-line">{script.description}</p>
          </article>
        </div>

        {/* Na mobitelu: opis → preuzimanje i ocjena → komentari; na računalu: bočni stupac */}
        <aside className="space-y-4 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <section className="bg-base-100 border-base-300 rounded-box space-y-3 border p-5">
            {script.file && (
              <div className="flex items-center gap-3">
                <Icon name="file" className="text-base-content/50 h-8 w-8 shrink-0" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold" title={script.file.name}>{script.file.name}</p>
                  <p className="text-base-content/60 text-xs">{script.file.format.toUpperCase()} · {formatSize(script.file.size)}</p>
                </div>
              </div>
            )}
            <a href={api.downloadUrl(script.id)} className="btn btn-secondary w-full" onClick={onDownload} download>
              <Icon name="download" className="h-4 w-4" />
              Preuzmi
            </a>
            {user ? (
              <button className={`btn w-full ${script.isFavorite ? 'btn-error btn-outline' : 'btn-outline'}`} onClick={toggleFavorite} disabled={favBusy}>
                <Icon name="heart" filled={script.isFavorite} className="h-4 w-4" />
                {script.isFavorite ? 'Ukloni iz omiljenih' : 'Dodaj u omiljene'}
              </button>
            ) : (
              <LoginHint>kako biste spremili skriptu u omiljene.</LoginHint>
            )}
            {script.canEdit && (
              <div className="border-base-200 flex gap-2 border-t pt-3">
                <Link to={`/skripte/${script.id}/uredi`} className="btn btn-ghost btn-sm flex-1">
                  <Icon name="edit" className="h-4 w-4" /> Uredi
                </Link>
                <button className="btn btn-ghost btn-sm text-error flex-1" onClick={() => setConfirmDelete(true)}>
                  <Icon name="trash" className="h-4 w-4" /> Obriši
                </button>
              </div>
            )}
          </section>

          <RatingPanel script={script} onChange={patch} />
        </aside>

        <div className="lg:col-start-1">
          <Comments scriptId={script.id} onCountChange={(d) => patch({ commentCount: script.commentCount + d })} />
        </div>
      </div>

      <ConfirmDialog open={confirmDelete} title="Obrisati skriptu?" busy={deleting} onConfirm={onDelete} onClose={() => setConfirmDelete(false)}>
        Skripta „{script.title}” bit će trajno obrisana, zajedno s datotekom te svim komentarima, ocjenama i oznakama omiljenih.
      </ConfirmDialog>
    </div>
  )
}
