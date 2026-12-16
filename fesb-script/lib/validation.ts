export const MAX_FILE_SIZE = 10 * 1024 * 1024 // 10 MB (FZ-05)
export const ALLOWED_EXTENSIONS = ['.pdf', '.docx', '.pptx'] as const

/** Returns an error message, or null if the file is valid. */
export function validateFile(file: File): string | null {
  const name = file.name.toLowerCase()
  if (!ALLOWED_EXTENSIONS.some((ext) => name.endsWith(ext))) {
    return 'Dopušteni formati su samo .pdf, .docx i .pptx.'
  }
  if (file.size > MAX_FILE_SIZE) {
    return `Datoteka je prevelika (${formatSize(file.size)}). Maksimalna veličina je 10 MB.`
  }
  if (file.size === 0) return 'Datoteka je prazna.'
  return null
}

export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('hr-HR', { day: '2-digit', month: '2-digit', year: 'numeric' })
}
