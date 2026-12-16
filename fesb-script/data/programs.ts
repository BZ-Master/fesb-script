import programsJson from '../db/programs.json'
import type { Course, Program, Semester } from '../types'

// Study programmes, semesters and courses live in db/programs.json.
export const PROGRAMS: Program[] = programsJson as Program[]

export const ALL_COURSES: { program: Program; semester: Semester; course: Course }[] = PROGRAMS.flatMap((program) =>
  program.semesters.flatMap((semester) => semester.courses.map((course) => ({ program, semester, course }))),
)

export function findCourse(courseId: string) {
  return ALL_COURSES.find((c) => c.course.id === courseId)
}

/** "CODE · Name" when the course has a code, otherwise just the name. */
export function courseTitle(course: Course): string {
  return course.code ? `${course.code} · ${course.name}` : course.name
}

export function courseLabel(courseId: string): string {
  const found = findCourse(courseId)
  if (!found) return 'Nepoznat kolegij'
  return `${found.program.name} · ${found.semester.number}. sem. · ${courseTitle(found.course)}`
}
