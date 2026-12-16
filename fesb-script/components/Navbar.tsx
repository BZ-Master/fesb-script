import { useAuth } from '../context/AuthContext'

export type View = 'browse' | 'profile'

interface Props {
  view: View
  onNavigate: (view: View) => void
  onLogin: () => void
  onRegister: () => void
  onUpload: () => void
}

function Navbar({ view, onNavigate, onLogin, onRegister, onUpload }: Props) {
  const { user } = useAuth()

  return (
    <div className="navbar bg-base-100 shadow-sm sticky top-0 z-30">
      <div className="navbar-start">
        <a className="btn btn-ghost text-xl" onClick={() => onNavigate('browse')}>
          FESB/Script
        </a>
      </div>

      <div className="navbar-end gap-2">
        {user ? (
          <>
            <button className="btn btn-primary btn-sm sm:btn-md" onClick={onUpload}>
              + <span className="hidden sm:inline">Učitaj skriptu</span>
            </button>
            <button
              className={`btn btn-ghost btn-circle avatar avatar-placeholder ${view === 'profile' ? 'ring ring-primary' : ''}`}
              onClick={() => onNavigate('profile')}
              aria-label="Profil"
              title="Profil"
            >
              <div className="bg-neutral text-neutral-content w-9 rounded-full">
                <span className="text-sm uppercase">{user.username.slice(0, 2)}</span>
              </div>
            </button>
          </>
        ) : (
          <>
            <span className="badge badge-ghost hidden md:inline-flex">Gost</span>
            <button className="btn btn-ghost btn-sm sm:btn-md" onClick={onLogin}>
              Prijava
            </button>
            <button className="btn btn-primary btn-sm sm:btn-md" onClick={onRegister}>
              Registracija
            </button>
          </>
        )}
      </div>
    </div>
  )
}

export default Navbar
