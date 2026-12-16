import { useState, type ChangeEvent, type FormEvent } from 'react'
import type { Script } from '../types'
import { useScripts } from '../context/ScriptsContext'
import { findCourse } from '../data/programs'
import { ALLOWED_EXTENSIONS, formatSize, validateFile } from '../lib/validation'
import CourseSelect, { EMPTY_SELECTION, type Selection } from './CourseSelect'

interface Props {
  /** If provided, the form edits this script; otherwise it uploads a new one. */
  script?: Script
  defaultCourseId?: string
  onClose: () => void
  onSaved: (message: string) => void
}

function selectionFromCourse(courseId?: string): Selection {
  const found = courseId ? findCourse(courseId) : undefined
  if (!courseId || !found) return EMPTY_SELECTION
  return { programId: found.program.id, semester: String(found.semester.number), courseId }
}

export default function ScriptFormModal({ script, defaultCourseId, onClose, onSaved }: Props) {
  const { addScript, updateScript } = useScripts()
  const isEdit = !!script

  const [title, setTitle] = useState(script?.title ?? '')
  const [description, setDescription] = useState(script?.description ?? '')
  const [selection, setSelection] = useState<Selection>(selectionFromCourse(script?.courseId ?? defaultCourseId))
  const [file, setFile] = useState<File | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const onFile = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] ?? null
    if (!f) return setFile(null)
    const err = validateFile(f)
    if (err) {
      setError(err)
      setFile(null)
      e.target.value = ''
      return
    }
    setError(null)
    setFile(f)
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim()) return setError('Naziv skripte je obavezan.')
    if (!description.trim()) return setError('Opis skripte je obavezan.')
    if (!selection.courseId) return setError('Odaberite smjer, semestar i kolegij.')
    if (!isEdit && !file) return setError('Odaberite datoteku za učitavanje.')

    setBusy(true)
    try {
      const input = { title, description, courseId: selection.courseId }
      if (script) {
        await updateScript(script.id, input, file ?? undefined)
        onSaved('Skripta je uspješno ažurirana.')
      } else if (file) {
        await addScript(input, file)
        onSaved('Skripta je uspješno učitana.')
      }
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Došlo je do pogreške.')
      setBusy(false)
    }
  }

  return (
    <div className="modal modal-open" role="dialog" aria-modal="true">
      <div className="modal-box max-w-2xl">
        <button className="btn btn-sm btn-circle btn-ghost absolute right-2 top-2" onClick={onClose} aria-label="Zatvori">
          ✕
        </button>
        <h3 className="text-lg font-bold mb-4">{isEdit ? 'Uredi skriptu' : 'Učitaj novu skriptu'}</h3>

        <form onSubmit={submit} className="flex flex-col gap-4">
          <label className="form-control">
            <span className="label-text mb-1">Naziv *</span>
            <input className="input input-bordered w-full" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} required />
          </label>

          <label className="form-control">
            <span className="label-text mb-1">Opis *</span>
            <textarea
              className="textarea textarea-bordered w-full h-28"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={1000}
              required
            />
          </label>

          <div>
            <span className="label-text mb-1 block">Studijski smjer → semestar → kolegij *</span>
            <CourseSelect value={selection} onChange={setSelection} />
          </div>

          <label className="form-control">
            <span className="label-text mb-1">
              Datoteka {isEdit ? '(neobavezno – zamjenjuje postojeću)' : '*'}
            </span>
            <input
              type="file"
              className="file-input file-input-bordered w-full"
              accept={ALLOWED_EXTENSIONS.join(',')}
              onChange={onFile}
            />
            <span className="label-text-alt mt-1 opacity-60">
              Dopušteno: .pdf, .docx, .pptx · najviše 10 MB
              {isEdit && script && ` · trenutno: ${script.fileName} (${formatSize(script.fileSize)})`}
            </span>
          </label>

          {error && (
            <div role="alert" className="alert alert-error alert-soft py-2 text-sm">
              {error}
            </div>
          )}

          <div className="modal-action mt-0">
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Odustani
            </button>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy && <span className="loading loading-spinner loading-sm" />}
              {isEdit ? 'Spremi promjene' : 'Učitaj'}
            </button>
          </div>
        </form>
      </div>
      <div className="modal-backdrop" onClick={onClose} />
    </div>
  )
}
