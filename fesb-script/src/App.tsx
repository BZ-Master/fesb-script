import type { ReactNode } from 'react'
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
import Layout from './components/Layout'
import { EmptyState, RequireAuth, Spinner } from './components/ui'
import { LoginPage, RegisterPage } from './pages/AuthPages'
import HomePage from './pages/HomePage'
import ScriptsPage from './pages/ScriptsPage'
import ScriptDetailPage from './pages/ScriptDetailPage'
import ScriptFormPage from './pages/ScriptFormPage'
import ProfilePage from './pages/ProfilePage'
import AdminPage from './pages/AdminPage'

/**
 * Pri prvom učitavanju prikazuje se sučelje za prijavu (okvir za modeliranje, 3.1):
 * korisnik se prijavljuje, registrira ili nastavlja kao gost.
 */
function EntryGate({ children }: { children: ReactNode }) {
  const { user, guest, loading } = useAuth()
  const location = useLocation()
  if (loading) return <Spinner />
  if (!user && !guest) return <Navigate to="/prijava" replace state={{ from: location.pathname + location.search }} />
  return <>{children}</>
}

export default function App() {
  return (
    <Routes>
      <Route path="/prijava" element={<LoginPage />} />
      <Route path="/registracija" element={<RegisterPage />} />
      <Route
        element={
          <EntryGate>
            <Layout />
          </EntryGate>
        }
      >
        <Route index element={<HomePage />} />
        <Route path="skripte" element={<ScriptsPage />} />
        <Route path="skripte/nova" element={<RequireAuth><ScriptFormPage /></RequireAuth>} />
        <Route path="skripte/:id" element={<ScriptDetailPage />} />
        <Route path="skripte/:id/uredi" element={<RequireAuth><ScriptFormPage /></RequireAuth>} />
        <Route path="profil" element={<RequireAuth><ProfilePage /></RequireAuth>} />
        <Route path="admin" element={<RequireAuth admin><AdminPage /></RequireAuth>} />
        <Route
          path="*"
          element={
            <EmptyState icon="file" title="Stranica ne postoji">
              <Link to="/" className="link">Natrag na početnu</Link>
            </EmptyState>
          }
        />
      </Route>
    </Routes>
  )
}
