import { useState } from 'react'
import { Icon } from './Icon'
import { formatRating } from '../lib/format'

/** Prikaz prosjeka u obliku zvjezdica (samo za čitanje). */
export function StarsDisplay({ value, size = 'h-4 w-4' }: { value: number | null; size?: string }) {
  const v = value ?? 0
  return (
    <span className="inline-flex" aria-label={value === null ? 'Nije ocijenjeno' : `Prosječna ocjena ${formatRating(value)} od 5`}>
      {[1, 2, 3, 4, 5].map((i) => {
        const fill = Math.max(0, Math.min(1, v - (i - 1)))
        return (
          <span key={i} className="relative inline-block">
            <Icon name="star" className={`${size} text-base-300`} filled />
            <span className="absolute inset-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
              <Icon name="star" className={`${size} text-secondary`} filled />
            </span>
          </span>
        )
      })}
    </span>
  )
}

/** Odabir ocjene 1–5 (FZ-14). */
export function StarInput({
  value,
  onChange,
  disabled,
}: {
  value: number | null
  onChange: (v: number) => void
  disabled?: boolean
}) {
  const [hover, setHover] = useState<number | null>(null)
  const shown = hover ?? value ?? 0
  const labels = ['', 'Loše', 'Može bolje', 'Dobro', 'Vrlo dobro', 'Odlično']
  return (
    <div className="flex items-center gap-3">
      <div className="flex" role="radiogroup" aria-label="Vaša ocjena" onMouseLeave={() => setHover(null)}>
        {[1, 2, 3, 4, 5].map((i) => (
          <button
            key={i}
            type="button"
            role="radio"
            aria-checked={value === i}
            aria-label={`${i} – ${labels[i]}`}
            disabled={disabled}
            className="cursor-pointer p-0.5 transition-transform hover:scale-110 disabled:cursor-not-allowed"
            onMouseEnter={() => setHover(i)}
            onFocus={() => setHover(i)}
            onBlur={() => setHover(null)}
            onClick={() => onChange(i)}
          >
            <Icon name="star" filled className={`h-7 w-7 ${i <= shown ? 'text-secondary' : 'text-base-300'}`} />
          </button>
        ))}
      </div>
      <span className="text-base-content/70 min-w-24 text-sm">{shown ? labels[shown] : 'Odaberite ocjenu'}</span>
    </div>
  )
}
