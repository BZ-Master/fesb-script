export type Role = 'guest' | 'user' | 'admin'

/** The logged-in user as the client sees it (never contains the password hash). */
export interface SessionUser {
  id: string
  username: string
  email: string
  role: Exclude<Role, 'guest'>
}

export interface Course {
  id: string
  /** Official course code, when known. */
  code?: string
  name: string
}

export interface Semester {
  number: number
  courses: Course[]
}

export interface Program {
  id: string
  name: string
  semesters: Semester[]
}

export interface Script {
  id: string
  title: string
  description: string
  courseId: string
  authorId: string
  authorUsername: string
  createdAt: string // ISO
  downloads: number
  fileName: string
  fileSize: number
}

export interface ScriptInput {
  title: string
  description: string
  courseId: string
}

export type SortKey = 'date-desc' | 'date-asc' | 'title-asc' | 'title-desc'
