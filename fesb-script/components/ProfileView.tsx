import type { ReactNode } from 'react'
import type { Script, SessionUser } from '../types'

interface Props {
  user: SessionUser
  /** Scripts authored by this user. */
  scripts: Script[]
  renderCard: (script: Script) => ReactNode
  onUpload: () => void
  onLogout: () => void
}

const ROLE_LABEL = { admin: 'Administrator', user: 'Registrirani korisnik' } as const

/** Profile content – rendered in place of the browse view, no page navigation. */
export default function ProfileView({ user, scripts, renderCard, onUpload, onLogout }: Props) {
  const totalDownloads = scripts.reduce((sum, s) => sum + s.downloads, 0)

  return (
    <div className="space-y-6">
      <div className="card bg-base-100 border border-base-300">
        <div className="card-body gap-4">
          <div className="flex flex-wrap items-center gap-4">
            <div className="avatar avatar-placeholder">
              <div className="bg-neutral text-neutral-content w-16 rounded-full">
                <span className="text-2xl uppercase">{user.username.slice(0, 2)}</span>
              </div>
            </div>
            <div className="min-w-0 flex-1">
              <h1 className="text-2xl font-bold wrap-anywhere">{user.username}</h1>
              <p className="opacity-70 wrap-anywhere">{user.email}</p>
              <span className={`badge mt-1 ${user.role === 'admin' ? 'badge-secondary' : 'badge-outline'}`}>
                {ROLE_LABEL[user.role]}
              </span>
            </div>
            <div className="flex gap-2">
              <button className="btn btn-primary btn-sm" onClick={onUpload}>
                + Učitaj skriptu
              </button>
              <button className="btn btn-outline btn-sm" onClick={onLogout}>
                Odjava
              </button>
            </div>
          </div>

          <div className="stats stats-vertical sm:stats-horizontal border border-base-300">
            <div className="stat">
              <div className="stat-title">Moje skripte</div>
              <div className="stat-value text-primary">{scripts.length}</div>
            </div>
            <div className="stat">
              <div className="stat-title">Ukupno preuzimanja</div>
              <div className="stat-value">{totalDownloads}</div>
            </div>
          </div>

          {user.role === 'admin' && (
            <p className="text-sm opacity-70">Kao administrator možete uređivati i brisati sve skripte na stranici Sve skripte.</p>
          )}
        </div>
      </div>

      <section>
        <h2 className="text-xl font-bold mb-3">Moje skripte</h2>
        {scripts.length === 0 ? (
          <div className="card bg-base-100 border border-base-300">
            <div className="card-body items-center text-center">
              <p className="opacity-70">Još niste učitali nijednu skriptu.</p>
            </div>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{scripts.map(renderCard)}</div>
        )}
      </section>
    </div>
  )
}
