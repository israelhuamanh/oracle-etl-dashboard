import {
  BarChart3,
  Database,
  LogIn,
  LogOut,
  UploadCloud,
} from 'lucide-react'
import type { User } from 'firebase/auth'
import type { ActiveTab } from '../types/api'

interface NavbarProps {
  activeTab: ActiveTab
  onSelectTab: (tab: ActiveTab) => void
  user: User | null
  authLoading: boolean
  onSignIn: () => void
  onSignOut: () => void
}

export function Navbar({
  activeTab,
  onSelectTab,
  user,
  authLoading,
  onSignIn,
  onSignOut,
}: NavbarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        {/* Identidad */}
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-white shadow-sm">
            <Database className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-semibold tracking-tight text-slate-900">
              Oracle Cloud ETL
            </p>
            <p className="text-xs text-slate-500">
              Automatización de Reportes Financieros
            </p>
          </div>
        </div>

        {/* Navegación principal */}
        <nav
          aria-label="Navegación principal"
          className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-100/80 p-1"
        >
          <button
            id="nav-dashboard"
            type="button"
            onClick={() => onSelectTab('dashboard')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-all ${
              activeTab === 'dashboard'
                ? 'bg-white text-slate-900 shadow-xs ring-1 ring-slate-200/80'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <BarChart3 className="h-4 w-4" />
            Dashboard
          </button>
          <button
            id="nav-upload"
            type="button"
            onClick={() => onSelectTab('upload')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-all ${
              activeTab === 'upload'
                ? 'bg-white text-slate-900 shadow-xs ring-1 ring-slate-200/80'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <UploadCloud className="h-4 w-4" />
            Cargar Datos
          </button>
        </nav>

        {/* Sesión de usuario */}
        <div className="flex items-center gap-2">
          {authLoading ? (
            <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-500">
              Verificando sesión...
            </span>
          ) : user ? (
            <div className="flex items-center gap-2">
              <span
                title={user.email ?? undefined}
                className="hidden max-w-[180px] truncate rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-800 sm:inline-block"
              >
                {user.displayName || user.email}
              </span>
              <button
                id="btn-sign-out"
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
              >
                <LogOut className="h-3.5 w-3.5" />
                Salir
              </button>
            </div>
          ) : (
            <button
              id="btn-sign-in"
              type="button"
              onClick={onSignIn}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-slate-800"
            >
              <LogIn className="h-3.5 w-3.5" />
              Iniciar sesión con Google
            </button>
          )}
        </div>
      </div>
    </header>
  )
}
