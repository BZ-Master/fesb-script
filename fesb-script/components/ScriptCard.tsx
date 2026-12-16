import type { Script } from '../types'
import { courseLabel } from '../data/programs'
import { formatDate, formatSize } from '../lib/validation'

interface Props {
  script: Script
  canEdit: boolean
  onDownload: (script: Script) => void
  onEdit: (script: Script) => void
  onDelete: (script: Script) => void
}

function ScriptCard({ script, canEdit, onDownload, onEdit, onDelete }: Props) {
  const ext = script.fileName.split('.').pop()?.toUpperCase() ?? ''

  return (
    <div className="card card-border bg-base-100 w-full">
      <div className="card-body gap-3">
        <div className="flex items-start justify-between gap-2">
          <h2 className="card-title leading-snug">{script.title}</h2>
          <span className="badge badge-outline shrink-0">{ext}</span>
        </div>

        <p className="text-sm opacity-80 line-clamp-4">{script.description}</p>

        <div className="badge badge-soft badge-primary h-auto py-1 text-left whitespace-normal">
          {courseLabel(script.courseId)}
        </div>

        <ul className="text-sm opacity-70 space-y-0.5">
          <li>Autor: <span className="font-medium">{script.authorUsername}</span></li>
          <li>Učitano: {formatDate(script.createdAt)}</li>
          <li>Preuzimanja: <span className="font-medium">{script.downloads}</span></li>
          <li className="truncate" title={script.fileName}>
            {script.fileName} · {formatSize(script.fileSize)}
          </li>
        </ul>

        <div className="card-actions justify-between items-center mt-1">
          <div className="flex gap-1">
            {canEdit && (
              <>
                <button className="btn btn-sm btn-ghost" onClick={() => onEdit(script)}>
                  Uredi
                </button>
                <button className="btn btn-sm btn-ghost text-error" onClick={() => onDelete(script)}>
                  Obriši
                </button>
              </>
            )}
          </div>
          {/* Everyone, including guests, can download (FZ-06). */}
          <button className="btn btn-primary btn-sm" onClick={() => onDownload(script)}>
            Preuzmi
          </button>
        </div>
      </div>
    </div>
  )
}

export default ScriptCard
