export interface User {
  id: number
  username: string
  email: string
  admin: boolean
}

export interface CourseRef {
  id: number
  name: string
  scriptCount: number
}

export interface Degree {
  code: number
  name: string
  scriptCount: number
  semesters: { semester: number; courses: CourseRef[] }[]
}

export interface Script {
  id: number
  title: string
  description: string
  uploadDate: string
  downloads: number
  course: { id: number; name: string; semester: number; degree: { code: number; name: string } }
  author: { id: number; username: string }
  file: { name: string; size: number; format: string } | null
  avgRating: number | null
  ratingCount: number
  commentCount: number
  isFavorite: boolean
  canEdit: boolean
  myRating?: number | null
  dateAdded?: string
}

export interface ScriptPage {
  items: Script[]
  total: number
  page: number
  pageSize: number
}

export interface Comment {
  id: number
  text: string
  publishDate: string
  editDate: string | null
  author: { id: number; username: string }
  canEdit: boolean
  canDelete: boolean
}

export interface Profile extends User {
  createdAt: string
  stats: { scripts: number; favorites: number; comments: number; ratings: number; downloads: number }
}

export interface AdminComment {
  id: number
  text: string
  publishDate: string
  editDate: string | null
  author: { id: number; username: string }
  script: { id: number; title: string }
}

export interface AdminUser extends User {
  createdAt: string
  scriptCount: number
  commentCount: number
}

export type SortKey = 'newest' | 'oldest' | 'title_asc' | 'title_desc' | 'downloads' | 'rating'
