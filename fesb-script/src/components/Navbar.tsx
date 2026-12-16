import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { Icon } from './Icon'

export function Wordmark({ className = 'text-xl' }: { className?: string }) {
  return (
    <span className={`font-extrabold tracking-tight ${className}`}>
      FESB<span className="wordmark-slash">/</span>SCRIPT
    </span>
  )
}

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `btn btn-ghost btn-sm font-medium text-primary-content hover:bg-white/10 ${isActive ? 'bg-white/15' : ''}`

export default function Navbar() {
  const { user, logout } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()

  const onLogout = () => {
    logout()
    toast.info('Odjavljeni ste.')
    navigate('/prijava')
  }

  const closeMenu = () => (document.activeElement as HTMLElement | null)?.blur()

  return (
    <header className="bg-primary text-primary-content sticky top-0 z-40 shadow-md">
      <nav className="navbar mx-auto max-w-6xl px-2 sm:px-4" aria-label="Glavna navigacija">
        <div className="navbar-start gap-1">
          {/* Mobilni izbornik */}
          <div className="dropdown md:hidden">
            <button tabIndex={0} className="btn btn-ghost btn-circle text-primary-content" aria-label="Izbornik">
              <Icon name="menu" />
            </button>
            <ul tabIndex={0} className="menu dropdown-content bg-base-100 text-base-content rounded-box z-50 mt-3 w-56 p-2 shadow-lg">
              <li><Link to="/" onClick={closeMenu}><Icon name="home" className="h-4 w-4" />Početna</Link></li>
              <li><Link to="/skripte" onClick={closeMenu}><Icon name="book" className="h-4 w-4" />Sve skripte</Link></li>
              {user && <li><Link to="/skripte/nova" onClick={closeMenu}><Icon name="upload" className="h-4 w-4" />Učitaj skriptu</Link></li>}
              {user?.admin && <li><Link to="/admin" onClick={closeMenu}><Icon name="shield" className="h-4 w-4" />Administracija</Link></li>}
            </ul>
          </div>
          <Link to="/" className="px-2" aria-label="FESB/SCRIPT – početna">
            <Wordmark />
          </Link>
        </div>

        <div className="navbar-center hidden md:flex gap-1">
          <NavLink to="/" end className={linkClass}>Početna</NavLink>
          <NavLink to="/skripte" className={linkClass}>Sve skripte</NavLink>
          {user?.admin && <NavLink to="/admin" className={linkClass}>Administracija</NavLink>}
        </div>

        <div className="navbar-end gap-2">
          {user ? (
            <>
              <Link to="/skripte/nova" className="btn btn-secondary btn-sm hidden sm:inline-flex">
                <Icon name="upload" className="h-4 w-4" />
                Učitaj
              </Link>
              <div className="dropdown dropdown-end">
                <button tabIndex={0} className="btn btn-ghost btn-sm text-primary-content gap-2 normal-case" aria-label="Korisnički izbornik">
                  <span className="bg-secondary text-secondary-content grid h-7 w-7 place-items-center rounded-full text-sm font-bold uppercase">
                    {user.username[0]}
                  </span>
                  <span className="hidden max-w-32 truncate sm:inline">{user.username}</span>
                </button>
                <ul tabIndex={0} className="menu dropdown-content bg-base-100 text-base-content rounded-box z-50 mt-3 w-56 p-2 shadow-lg">
                  <li className="menu-title">
                    <span className="truncate">{user.username}{user.admin && ' · administrator'}</span>
                  </li>
                  <li><Link to="/profil" onClick={closeMenu}><Icon name="user" className="h-4 w-4" />Moj profil</Link></li>
                  <li><Link to="/profil?tab=favoriti" onClick={closeMenu}><Icon name="heart" className="h-4 w-4" />Omiljene skripte</Link></li>
                  <li><button onClick={onLogout}><Icon name="logout" className="h-4 w-4" />Odjava</button></li>
                </ul>
              </div>
            </>
          ) : (
            <>
              <Link to="/prijava" className="btn btn-ghost btn-sm text-primary-content">Prijava</Link>
              <Link to="/registracija" className="btn btn-secondary btn-sm">Registracija</Link>
            </>
          )}
        </div>
      </nav>
    </header>
  )
}
