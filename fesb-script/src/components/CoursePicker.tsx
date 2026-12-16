// Kaskadni odabir smjer → semestar → kolegij (FZ-10, FZ-11)
import type { Degree } from '../api/types'

export interface CourseSelection {
  degree: string
  semester: string
  course: string
}

export default function CoursePicker({
  degrees,
  value,
  onChange,
  required = false,
  allowAll = true,
  layout = 'stack',
}: {
  degrees: Degree[]
  value: CourseSelection
  onChange: (v: CourseSelection) => void
  required?: boolean
  allowAll?: boolean
  layout?: 'stack' | 'row'
}) {
  const degree = degrees.find((d) => String(d.code) === value.degree)
  const semesters = degree?.semesters ?? []
  const semester = semesters.find((s) => String(s.semester) === value.semester)
  const courses = semester?.courses ?? []


  return (
    <div className={layout === 'row' ? 'grid gap-3 sm:grid-cols-3' : 'space-y-3'}>
      <label className="block">
        <span className="mb-1 block text-sm font-medium">Studijski smjer{required && ' *'}</span>
        <select
          className="select w-full"
          value={value.degree}
          onChange={(e) => onChange({ degree: e.target.value, semester: '', course: '' })}
          required={required}
        >
          <option value="">{allowAll ? 'Svi smjerovi' : 'Odaberite smjer'}</option>
          {degrees.map((d) => (
            <option key={d.code} value={d.code}>{d.name}</option>
          ))}
        </select>
      </label>
      <label className="block">
        <span className="mb-1 block text-sm font-medium">Semestar{required && ' *'}</span>
        <select
          className="select w-full"
          value={value.semester}
          disabled={!degree}
          onChange={(e) => onChange({ ...value, semester: e.target.value, course: '' })}
          required={required}
        >
          <option value="">{degree ? allowAll ? 'Svi semestri' : 'Odaberite semestar' : 'Najprije odaberite smjer'}</option>
          {semesters.map((s) => (
            <option key={s.semester} value={s.semester}>{s.semester}. semestar</option>
          ))}
        </select>
      </label>
      <label className="block">
        <span className="mb-1 block text-sm font-medium">Kolegij{required && ' *'}</span>
        <select
          className="select w-full"
          value={value.course}
          disabled={!semester}
          onChange={(e) => onChange({ ...value, course: e.target.value })}
          required={required}
        >
          <option value="">{semester ? allowAll ? 'Svi kolegiji' : 'Odaberite kolegij' : 'Najprije odaberite semestar'}</option>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </label>
    </div>
  )
}

/** Pronalazi smjer i semestar za zadani kolegij. */
export function selectionForCourse(degrees: Degree[], courseId: number): CourseSelection {
  for (const d of degrees)
    for (const s of d.semesters)
      if (s.courses.some((c) => c.id === courseId)) return { degree: String(d.code), semester: String(s.semester), course: String(courseId) }
  return { degree: '', semester: '', course: '' }
}
