import {
  BarChart3,
  CheckCircle2,
  Database,
  RefreshCw,
  UploadCloud,
  XCircle,
} from 'lucide-react'
import type { ActiveTab } from '../types/api'

interface NavbarProps {
  activeTab: ActiveTab
  onSelectTab: (tab: ActiveTab) => void
  apiStatus: 'checking' | 'online' | 'offline'
  onCheckHealth: () => void
}

export function Navbar({
  activeTab,
  onSelectTab,
  apiStatus,
  onCheckHealth,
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
              Automatización de Reportes &amp; Data Mart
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

        {/* Estado de la API */}
        <div className="flex items-center gap-2">
          <button
            id="btn-api-health"
            type="button"
            onClick={onCheckHealth}
            title="Verificar conexión con el backend FastAPI"
            className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
              apiStatus === 'online'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                : apiStatus === 'offline'
                  ? 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                  : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
            }`}
          >
            {apiStatus === 'online' && <CheckCircle2 className="h-3.5 w-3.5" />}
            {apiStatus === 'offline' && <XCircle className="h-3.5 w-3.5" />}
            {apiStatus === 'checking' && (
              <RefreshCw className="h-3.5 w-3.5 animate-spin" />
            )}
            <span>
              {apiStatus === 'online'
                ? 'API Conectada'
                : apiStatus === 'offline'
                  ? 'API Sin Conexión'
                  : 'Verificando API...'}
            </span>
          </button>
        </div>
      </div>
    </header>
  )
}
