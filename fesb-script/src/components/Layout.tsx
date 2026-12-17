import { Outlet } from 'react-router-dom'
import Navbar, { FesbLogo, Wordmark } from './Navbar'

export default function Layout() {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:py-8">
        <Outlet />
      </main>
      <footer className="border-base-300 text-base-content/60 border-t text-sm">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-1 px-4 py-5 sm:flex-row">
          <span className="flex items-center gap-3">
            <FesbLogo className="h-7" />
            <Wordmark className="text-base text-base-content/80" />
          </span>
          <span>Fakultet elektrotehnike, strojarstva i brodogradnje · studentski projekt</span>
        </div>
      </footer>
    </div>
  )
}
