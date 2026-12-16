import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Script, ScriptInput, SessionUser } from '../types'
import { api, apiBlob, uploadInit } from '../lib/api'

/** FZ-03 / FZ-04: admins can modify everything, registered users only their own materials. (UI hint only – the API enforces it.) */
export function canModify(user: SessionUser | null, script: Script): boolean {
  if (!user) return false
  return user.role === 'admin' || script.authorId === user.id
}

interface ScriptsContextValue {
  scripts: Script[]
  loading: boolean
  loadError: string | null
  addScript: (input: ScriptInput, file: File) => Promise<void>
  updateScript: (id: string, input: ScriptInput, file?: File) => Promise<void>
  /** Deletes the script, its file and all related data. */
  deleteScript: (id: string) => Promise<void>
  downloadScript: (script: Script) => Promise<void>
}

const ScriptsContext = createContext<ScriptsContextValue | null>(null)

export function ScriptsProvider({ children }: { children: ReactNode }) {
  const [scripts, setScripts] = useState<Script[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    try {
      setScripts(await api<Script[]>('/api/scripts'))
      setLoadError(null)
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : 'Učitavanje skripti nije uspjelo.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  const addScript = useCallback<ScriptsContextValue['addScript']>(
    async (input, file) => {
      await api('/api/scripts', { method: 'POST', ...uploadInit(input, file) })
      await refresh()
    },
    [refresh],
  )

  const updateScript = useCallback<ScriptsContextValue['updateScript']>(
    async (id, input, file) => {
      await api(`/api/scripts/${id}`, { method: 'PUT', ...uploadInit(input, file) })
      await refresh()
    },
    [refresh],
  )

  const deleteScript = useCallback<ScriptsContextValue['deleteScript']>(
    async (id) => {
      await api(`/api/scripts/${id}`, { method: 'DELETE' })
      await refresh()
    },
    [refresh],
  )

  const downloadScript = useCallback<ScriptsContextValue['downloadScript']>(
    async (script) => {
      const blob = await apiBlob(`/api/scripts/${script.id}/download`)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = script.fileName
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
      await refresh() // pick up the new download count
    },
    [refresh],
  )

  const value = useMemo(
    () => ({ scripts, loading, loadError, addScript, updateScript, deleteScript, downloadScript }),
    [scripts, loading, loadError, addScript, updateScript, deleteScript, downloadScript],
  )

  return <ScriptsContext.Provider value={value}>{children}</ScriptsContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useScripts() {
  const ctx = useContext(ScriptsContext)
  if (!ctx) throw new Error('useScripts must be used inside ScriptsProvider')
  return ctx
}
