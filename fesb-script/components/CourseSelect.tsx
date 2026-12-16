import { courseTitle, PROGRAMS } from '../data/programs'

export interface Selection {
  programId: string
  semester: string // '' = all semesters, otherwise the semester number as a string
  courseId: string
}

export const EMPTY_SELECTION: Selection = { programId: '', semester: '', courseId: '' }

interface Props {
  value: Selection
  onChange: (next: Selection) => void
  /** true: first option is "All ..." (filtering); false: selection is required (form). */
  withAll?: boolean
  className?: string
}

export default function CourseSelect({ value, onChange, withAll = false, className = '' }: Props) {
  const program = PROGRAMS.find((p) => p.id === value.programId)
  const semester = program?.semesters.find((s) => String(s.number) === value.semester)

  return (
    <div className={`grid gap-2 sm:grid-cols-3 ${className}`}>
      <select
        className="select select-bordered w-full"
        aria-label="Studijski smjer"
        value={value.programId}
        onChange={(e) => onChange({ programId: e.target.value, semester: '', courseId: '' })}
      >
        <option value="">{withAll ? 'Svi smjerovi' : 'Odaberi smjer…'}</option>
        {PROGRAMS.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>

      <select
        className="select select-bordered w-full"
        aria-label="Semestar"
        disabled={!program}
        value={value.semester}
        onChange={(e) => onChange({ ...value, semester: e.target.value, courseId: '' })}
      >
        <option value="">{withAll ? 'Svi semestri' : 'Odaberi semestar…'}</option>
        {program?.semesters.map((s) => (
          <option key={s.number} value={s.number}>
            {s.number}. semestar
          </option>
        ))}
      </select>

      <select
        className="select select-bordered w-full"
        aria-label="Kolegij"
        disabled={!semester}
        value={value.courseId}
        onChange={(e) => onChange({ ...value, courseId: e.target.value })}
      >
        <option value="">{withAll ? 'Svi kolegiji' : 'Odaberi kolegij…'}</option>
        {semester?.courses.map((c) => (
          <option key={c.id} value={c.id}>
            {courseTitle(c)}
          </option>
        ))}
      </select>
    </div>
  )
}
