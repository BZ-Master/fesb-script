import { useEffect, useRef, type ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { Icon, type IconName } from './Icon'

export function Spinner({ label = 'Učitavanje…' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-16 text-base-content/60" role="status">
      <span className="loading loading-spinner loading-md" />
      <span>{label}</span>
    </div>
  )
}

export function EmptyState({ icon = 'folder', title, children }: { icon?: IconName; title: string; children?: ReactNode }) {
  return (
    <div className="bg-base-100 border-base-300 rounded-box flex flex-col items-center gap-2 border border-dashed px-6 py-12 text-center">
      <Icon name={icon} className="text-base-content/30 h-10 w-10" />
      <p className="font-semibold">{title}</p>
      {children && <div className="text-base-content/70 text-sm">{children}</div>}
    </div>
  )
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="alert alert-error alert-soft">
      <span>{message}</span>
      {onRetry && (
        <button className="btn btn-sm" onClick={onRetry}>
          Pokušaj ponovno
        </button>
      )}
    </div>
  )
}

/** Dijalog potvrde za nepovratne radnje (brisanje). */
export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel = 'Obriši',
  busy,
  onConfirm,
  onClose,
}: {
  open: boolean
  title: string
  children: ReactNode
  confirmLabel?: string
  busy?: boolean
  onConfirm: () => void
  onClose: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])
  return (
    <dialog ref={ref} className="modal" onClose={onClose}>
      <div className="modal-box">
        <h3 className="text-lg font-bold">{title}</h3>
        <div className="text-base-content/80 py-4">{children}</div>
        <div className="modal-action">
          <button className="btn btn-ghost" onClick={onClose} disabled={busy}>
            Odustani
          </button>
          <button className="btn btn-error" onClick={onConfirm} disabled={busy}>
            {busy && <span className="loading loading-spinner loading-sm" />}
            {confirmLabel}
          </button>
        </div>
      </div>
      <form method="dialog" className="modal-backdrop">
        <button aria-label="Zatvori">zatvori</button>
      </form>
    </dialog>
  )
}

export function Pagination({ page, total, pageSize, onChange }: { page: number; total: number; pageSize: number; onChange: (p: number) => void }) {
  const pages = Math.ceil(total / pageSize)
  if (pages <= 1) return null
  return (
    <nav className="join mt-8 flex justify-center" aria-label="Stranice">
      <button className="join-item btn btn-sm" disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label="Prethodna stranica">
        «
      </button>
      {Array.from({ length: pages }, (_, i) => i + 1)
        .filter((p) => p === 1 || p === pages || Math.abs(p - page) <= 1)
        .map((p, i, arr) => (
          <span key={p} className="contents">
            {i > 0 && arr[i - 1] !== p - 1 && <button className="join-item btn btn-sm btn-disabled">…</button>}
            <button
              className={`join-item btn btn-sm ${p === page ? 'btn-primary' : ''}`}
              aria-current={p === page ? 'page' : undefined}
              onClick={() => onChange(p)}
            >
              {p}
            </button>
          </span>
        ))}
      <button className="join-item btn btn-sm" disabled={page >= pages} onClick={() => onChange(page + 1)} aria-label="Sljedeća stranica">
        »
      </button>
    </nav>
  )
}

/** Stranice samo za prijavljene (FZ-02, NZ-06). */
export function RequireAuth({ children, admin = false }: { children: ReactNode; admin?: boolean }) {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) return <Spinner />
  if (!user) return <Navigate to="/prijava" replace state={{ from: location.pathname + location.search }} />
  if (admin && !user.admin) {
    return <ErrorState message="Ova stranica dostupna je samo administratorima." />
  }
  return <>{children}</>
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{title}</h1>
        {subtitle && <div className="text-base-content/70 mt-1">{subtitle}</div>}
      </div>
      {actions && <div className="flex gap-2">{actions}</div>}
    </div>
  )
}
