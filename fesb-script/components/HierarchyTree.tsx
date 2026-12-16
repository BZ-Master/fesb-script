import { courseTitle, PROGRAMS } from '../data/programs'
import type { Script } from '../types'
import type { Selection } from './CourseSelect'
import { EMPTY_SELECTION } from './CourseSelect'

interface Props {
  scripts: Script[]
  value: Selection
  onChange: (next: Selection) => void
}

/** Hierarchy navigation: study programme → semester → course (FZ-10). */
export default function HierarchyTree({ scripts, value, onChange }: Props) {
  const countFor = (prefix: string) => scripts.filter((s) => s.courseId.startsWith(prefix)).length

  // Long names wrap inside the sidebar instead of overflowing it.
  const item = (label: string, count: number) => (
    <>
      <span className="min-w-0 flex-1 whitespace-normal wrap-anywhere">{label}</span>
      <span className="badge badge-sm badge-ghost shrink-0">{count}</span>
    </>
  )
  const linkClass = (active: boolean) => `flex items-start gap-2 ${active ? 'menu-active' : ''}`

  return (
    <ul className="menu flex-nowrap bg-base-100 rounded-box w-full max-h-[calc(100vh-6rem)] overflow-y-auto overflow-x-hidden border border-base-300">
      <li className="menu-title">Hijerarhija</li>
      <li>
        <a className={linkClass(!value.programId)} onClick={() => onChange(EMPTY_SELECTION)}>
          {item('Svi smjerovi', scripts.length)}
        </a>
      </li>

      {PROGRAMS.map((program) => {
        const programOpen = value.programId === program.id
        return (
          <li key={program.id}>
            <a
              className={linkClass(programOpen && !value.semester)}
              onClick={() => onChange({ programId: program.id, semester: '', courseId: '' })}
            >
              {item(program.name, countFor(`${program.id}-`))}
            </a>

            {programOpen && (
              <ul>
                {program.semesters.map((sem) => {
                  const semOpen = value.semester === String(sem.number)
                  return (
                    <li key={sem.number}>
                      <a
                        className={linkClass(semOpen && !value.courseId)}
                        onClick={() => onChange({ programId: program.id, semester: String(sem.number), courseId: '' })}
                      >
                        {item(`${sem.number}. semestar`, countFor(`${program.id}-s${sem.number}-`))}
                      </a>

                      {semOpen && (
                        <ul>
                          {sem.courses.map((course) => (
                            <li key={course.id}>
                              <a
                                className={linkClass(value.courseId === course.id)}
                                onClick={() =>
                                  onChange({ programId: program.id, semester: String(sem.number), courseId: course.id })
                                }
                              >
                                {item(courseTitle(course), countFor(course.id))}
                              </a>
                            </li>
                          ))}
                        </ul>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </li>
        )
      })}
    </ul>
  )
}
