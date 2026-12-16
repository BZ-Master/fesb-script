// Učitavanje i uređivanje skripte (FZ-03, FZ-04, FZ-05)
import { useEffect, useRef, useState, type DragEvent, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../api/client'
import { useToast } from '../context/ToastContext'
import { useAsync } from '../lib/useAsync'
import { ALLOWED_EXT, MAX_FILE_SIZE, formatSize } from '../lib/format'
import CoursePicker, { selectionForCourse, type CourseSelection } from '../components/CoursePicker'
import { Icon } from '../components/Icon'
import { ErrorState, PageHeader, Spinner } from '../components/ui'

function checkFile(f: File): string | null {
  const ext = f.name.split('.').pop()?.toLowerCase() ?? ''
  if (!ALLOWED_EXT.includes(ext)) return 'Dopušteni su samo formati .pdf, .docx i .pptx.'
  if (f.size > MAX_FILE_SIZE) return `Datoteka je prevelika (${formatSize(f.size)}). Najveća dopuštena veličina je 10 MB.`
  return null
}

export default function ScriptFormPage() {
  const params = useParams()
  const editId = params.id ? Number(params.id) : null
  const navigate = useNavigate()
  const toast = useToast()
  const fileInput = useRef<HTMLInputElement>(null)

  const degrees = useAsync(() => api.degrees(), [])
  const existing = useAsync(() => (editId ? api.script(editId) : Promise.resolve(null)), [editId])

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [sel, setSel] = useState<CourseSelection>({ degree: '', semester: '', course: '' })
  const [file, setFile] = useState<File | null>(null)
  const [dragOver, setDragOver] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)

  // Popunjavanje obrasca pri uređivanju
  useEffect(() => {
    const s = existing.data
    if (!s || !degrees.data) return
    setTitle(s.title)
    setDescription(s.description)
    setSel(selectionForCourse(degrees.data, s.course.id))
  }, [existing.data, degrees.data])

  if (degrees.loading || existing.loading) return <Spinner />
  if (degrees.error) return <ErrorState message={degrees.error} onRetry={degrees.reload} />
  if (editId && (existing.error || !existing.data)) return <ErrorState message={existing.error ?? 'Skripta ne postoji.'} />
  if (existing.data && !existing.data.canEdit) return <ErrorState message="Možete uređivati samo vlastite skripte." />

  const pickFile = (f: File | undefined | null) => {
    if (!f) return
    const err = checkFile(f)
    setErrors((e) => ({ ...e, file: err ?? '' }))
    setFile(err ? null : f)
    if (err && fileInput.current) fileInput.current.value = ''
  }

  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    pickFile(e.dataTransfer.files[0])
  }

  const validate = () => {
    const e: Record<string, string> = {}
    if (title.trim().length < 3) e.title = 'Naziv mora imati najmanje 3 znaka.'
    if (description.trim().length < 10) e.description = 'Opis je obavezan (najmanje 10 znakova).'
    if (!sel.course) e.course = 'Odaberite smjer, semestar i kolegij.'
    if (!editId && !file) e.file = 'Odaberite datoteku.'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!validate()) return toast.error('Provjerite označena polja.')
    const fd = new FormData()
    fd.append('title', title.trim())
    fd.append('description', description.trim())
    fd.append('courseId', sel.course)
    if (file) fd.append('file', file)
    setBusy(true)
    try {
      const s = editId ? await api.updateScript(editId, fd) : await api.createScript(fd)
      toast.success(editId ? 'Promjene su spremljene.' : 'Skripta je uspješno učitana!')
      navigate(`/skripte/${s.id}`)
    } catch (err) {
      toast.error(err)
    } finally {
      setBusy(false)
    }
  }

  const fieldError = (k: string) => errors[k] && <span className="text-error mt-1 block text-sm">{errors[k]}</span>

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader
        title={editId ? 'Uredi skriptu' : 'Učitaj skriptu'}
        subtitle={editId ? existing.data?.title : 'Podijelite skriptu, riješene kolokvije ili druge materijale s kolegama.'}
      />
      <form onSubmit={submit} className="bg-base-100 border-base-300 rounded-box space-y-5 border p-6" noValidate>
        <label className="block">
          <span className="mb-1 block text-sm font-medium">Naziv *</span>
          <input
            className={`input w-full ${errors.title ? 'input-error' : ''}`}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={200}
            placeholder="npr. Matematika 1 – riješeni kolokviji 2025."
          />
          {fieldError('title')}
        </label>

        <label className="block">
          <span className="mb-1 block text-sm font-medium">Opis *</span>
          <textarea
            className={`textarea w-full ${errors.description ? 'textarea-error' : ''}`}
            rows={5}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={5000}
            placeholder="Što skripta sadrži, za koji ispit ili kolokvij je korisna…"
          />
          <span className="text-base-content/50 mt-1 block text-right text-xs">{description.length}/5000</span>
          {fieldError('description')}
        </label>

        <fieldset>
          <legend className="mb-2 text-sm font-medium">Kolegij *</legend>
          <CoursePicker degrees={degrees.data!} value={sel} onChange={setSel} required allowAll={false} layout="row" />
          {fieldError('course')}
        </fieldset>

        <div>
          <span className="mb-1 block text-sm font-medium">Datoteka {editId ? '(nije obavezno – zamjenjuje postojeću)' : '*'}</span>
          <div
            onDragOver={(e) => { e.preventDefault(); setDragOver(true) }}
            onDragLeave={() => setDragOver(false)}
            onDrop={onDrop}
            onClick={() => fileInput.current?.click()}
            onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && fileInput.current?.click()}
            role="button"
            tabIndex={0}
            className={`rounded-box flex cursor-pointer flex-col items-center gap-2 border-2 border-dashed px-4 py-8 text-center transition-colors ${
              dragOver ? 'border-secondary bg-secondary/10' : errors.file ? 'border-error' : 'border-base-300 hover:border-secondary'
            }`}
          >
            <Icon name={file ? 'check' : 'upload'} className={`h-8 w-8 ${file ? 'text-success' : 'text-base-content/40'}`} />
            {file ? (
              <>
                <span className="font-semibold break-all">{file.name}</span>
                <span className="text-base-content/60 text-sm">{formatSize(file.size)} · kliknite za promjenu</span>
              </>
            ) : (
              <>
                <span className="font-semibold">Povucite datoteku ovdje ili kliknite za odabir</span>
                <span className="text-base-content/60 text-sm">
                  {editId && existing.data?.file ? `Trenutno: ${existing.data.file.name} · ` : ''}PDF, DOCX ili PPTX, najviše 10 MB
                </span>
              </>
            )}
          </div>
          <input
            ref={fileInput}
            type="file"
            className="hidden"
            accept=".pdf,.docx,.pptx"
            onChange={(e) => pickFile(e.target.files?.[0])}
          />
          {fieldError('file')}
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Link to={editId ? `/skripte/${editId}` : '/skripte'} className="btn btn-ghost">Odustani</Link>
          <button className="btn btn-primary" disabled={busy}>
            {busy && <span className="loading loading-spinner loading-sm" />}
            {editId ? 'Spremi promjene' : 'Učitaj skriptu'}
          </button>
        </div>
      </form>
    </div>
  )
}
