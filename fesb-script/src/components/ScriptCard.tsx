import { Link } from 'react-router-dom'
import type { Script } from '../api/types'
import { formatDate, formatRating, plural } from '../lib/format'
import { Icon } from './Icon'
import { StarsDisplay } from './StarRating'

export function FormatBadge({ format }: { format?: string }) {
  if (!format) return null
  const color = format === 'pdf' ? 'bg-red-100 text-red-800' : format === 'docx' ? 'bg-blue-100 text-blue-800' : 'bg-orange-100 text-orange-800'
  return <span className={`rounded px-1.5 py-0.5 text-xs font-bold uppercase ${color}`}>{format}</span>
}

export default function ScriptCard({ script }: { script: Script }) {
  const s = script
  return (
    <article className="card bg-base-100 border-base-300 border transition-shadow hover:shadow-md">
      <div className="card-body gap-3 p-5">
        <div className="text-base-content/60 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
          <FormatBadge format={s.file?.format} />
          <span className="truncate">{s.course.degree.name}</span>
          <span aria-hidden>·</span>
          <span>{s.course.semester}. semestar</span>
          {s.isFavorite && (
            <span className="text-error ml-auto" title="U omiljenima">
              <Icon name="heart" filled className="h-4 w-4" title="U omiljenima" />
            </span>
          )}
        </div>

        <h3 className="card-title text-lg leading-snug">
          <Link to={`/skripte/${s.id}`} className="hover:underline after:absolute after:inset-0">
            {s.title}
          </Link>
        </h3>
        <p className="text-accent -mt-2 text-sm font-semibold">{s.course.name}</p>
        <p className="text-base-content/75 line-clamp-2 text-sm">{s.description}</p>

        <div className="border-base-200 text-base-content/70 mt-auto flex flex-wrap items-center gap-x-4 gap-y-1 border-t pt-3 text-sm">
          <span className="flex items-center gap-1.5" title={`${s.ratingCount} ${plural(s.ratingCount, 'ocjena', 'ocjene', 'ocjena')}`}>
            <StarsDisplay value={s.avgRating} />
            <span className="font-semibold text-base-content">{formatRating(s.avgRating)}</span>
          </span>
          <span className="flex items-center gap-1" title="Broj preuzimanja">
            <Icon name="download" className="h-4 w-4" />
            {s.downloads}
          </span>
          <span className="flex items-center gap-1" title="Broj komentara">
            <Icon name="comment" className="h-4 w-4" />
            {s.commentCount}
          </span>
          <span className="ml-auto text-xs">
            {s.author.username} · {formatDate(s.uploadDate)}
          </span>
        </div>
      </div>
    </article>
  )
}
