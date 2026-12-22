import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, RefreshCw } from 'lucide-react'
import { ChartsSection } from './components/ChartsSection'
import { EtlHistoryTable } from './components/EtlHistoryTable'
import { FilterBar } from './components/FilterBar'
import { KpiCards } from './components/KpiCards'
import { Navbar } from './components/Navbar'
import { TransactionsTable } from './components/TransactionsTable'
import { UploadPanel } from './components/UploadPanel'
import {
  API_BASE_URL,
  ApiError,
  getEtlRuns,
  getHealth,
  getKpis,
  getTransacciones,
} from './services/apiClient'
import type {
  ActiveTab,
  AvailableFilters,
  DashboardFilters,
  EtlRunItem,
  KpisResponse,
  PaginatedTransaccionesResponse,
} from './types/api'

const INITIAL_FILTERS: DashboardFilters = {
  area: '',
  estado: '',
  moneda: '',
  mes: '',
}

const EMPTY_AVAILABLE_FILTERS: AvailableFilters = {
  areas: [],
  estados: [],
  monedas: [],
  meses: [],
}

const PAGE_SIZE = 10

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard')
  const [apiStatus, setApiStatus] = useState<'checking' | 'online' | 'offline'>(
    'checking',
  )

  const [filters, setFilters] = useState<DashboardFilters>(INITIAL_FILTERS)
  const [searchInput, setSearchInput] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [page, setPage] = useState(1)

  const [kpis, setKpis] = useState<KpisResponse | null>(null)
  const [transacciones, setTransacciones] =
    useState<PaginatedTransaccionesResponse | null>(null)
  const [etlRuns, setEtlRuns] = useState<EtlRunItem[]>([])

  const [isLoadingDashboard, setIsLoadingDashboard] = useState(false)
  const [isLoadingRuns, setIsLoadingRuns] = useState(false)
  const [dashboardError, setDashboardError] = useState<string | null>(null)

  // Debounce de 300ms para el buscador de transacciones
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput)
      setPage(1)
    }, 300)
    return () => window.clearTimeout(timer)
  }, [searchInput])

  const checkHealth = useCallback(async () => {
    setApiStatus('checking')
    try {
      const res = await getHealth()
      setApiStatus(res.status === 'ok' ? 'online' : 'offline')
    } catch {
      setApiStatus('offline')
    }
  }, [])

  const fetchEtlRuns = useCallback(async () => {
    setIsLoadingRuns(true)
    try {
      const runs = await getEtlRuns(20)
      setEtlRuns(runs)
    } catch {
      // El indicador de estado de la API refleja la desconexión
    } finally {
      setIsLoadingRuns(false)
    }
  }, [])

  const fetchDashboardData = useCallback(async () => {
    setIsLoadingDashboard(true)
    setDashboardError(null)
    try {
      const [kpisRes, txRes] = await Promise.all([
        getKpis(filters),
        getTransacciones({
          ...filters,
          search: debouncedSearch,
          page,
          page_size: PAGE_SIZE,
        }),
      ])
      setKpis(kpisRes)
      setTransacciones(txRes)
      setApiStatus('online')
    } catch (err) {
      if (err instanceof ApiError) {
        setDashboardError(err.detail)
      } else {
        setDashboardError(
          `No se pudo conectar con la API (${API_BASE_URL}). Verifica que el servidor FastAPI esté activo.`,
        )
        setApiStatus('offline')
      }
    } finally {
      setIsLoadingDashboard(false)
    }
  }, [filters, debouncedSearch, page])

  // Verificación inicial de salud e historial ETL
  useEffect(() => {
    void checkHealth()
    void fetchEtlRuns()
  }, [checkHealth, fetchEtlRuns])

  // Recargar KPIs y tabla cuando cambian filtros, búsqueda o página
  useEffect(() => {
    void fetchDashboardData()
  }, [fetchDashboardData])

  const handleChangeFilter = (key: keyof DashboardFilters, value: string) => {
    setFilters((prev) => ({ ...prev, [key]: value }))
    setPage(1)
  }

  const handleResetFilters = () => {
    setFilters(INITIAL_FILTERS)
    setPage(1)
  }

  const handleClearAllFiltersAndSearch = () => {
    setFilters(INITIAL_FILTERS)
    setSearchInput('')
    setDebouncedSearch('')
    setPage(1)
  }

  const handleUploadComplete = (succeeded: boolean) => {
    void fetchEtlRuns()
    if (succeeded) {
      setPage(1)
      void fetchDashboardData()
    }
  }

  const availableFilters = kpis?.filtros_disponibles ?? EMPTY_AVAILABLE_FILTERS
  const hasAnyDataInDb =
    (availableFilters.areas.length > 0 ||
      availableFilters.monedas.length > 0 ||
      (kpis?.total_transacciones ?? 0) > 0)
  const latestRun = etlRuns.length > 0 ? etlRuns[0] : null

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Navbar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        apiStatus={apiStatus}
        onCheckHealth={() => {
          void checkHealth()
          void fetchEtlRuns()
          void fetchDashboardData()
        }}
      />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {activeTab === 'dashboard' ? (
          <div className="space-y-6">
            {/* Encabezado de vista Dashboard */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                  Dashboard Financiero Oracle Cloud
                </h1>
                <p className="mt-1 text-sm text-slate-500">
                  Indicadores consolidados desde el Data Mart SQL con separación estricta
                  de monedas PEN y USD.
                </p>
              </div>
              <button
                id="btn-refresh-dashboard"
                type="button"
                onClick={() => {
                  void fetchDashboardData()
                  void fetchEtlRuns()
                }}
                disabled={isLoadingDashboard}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 shadow-2xs transition hover:bg-slate-50 disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isLoadingDashboard ? 'animate-spin' : ''}`}
                />
                Actualizar datos
              </button>
            </div>

            {dashboardError && (
              <div
                role="alert"
                className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
              >
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                <div>
                  <p className="font-semibold">Error al consultar el backend</p>
                  <p className="mt-0.5 text-xs text-amber-800">{dashboardError}</p>
                </div>
              </div>
            )}

            <FilterBar
              filters={filters}
              availableFilters={availableFilters}
              onChangeFilter={handleChangeFilter}
              onResetFilters={handleResetFilters}
              isLoading={isLoadingDashboard}
            />

            <KpiCards
              kpis={kpis}
              latestRun={latestRun}
              isLoading={isLoadingDashboard}
            />

            <ChartsSection
              kpis={kpis}
              selectedCurrencyFilter={filters.moneda}
            />

            <TransactionsTable
              data={transacciones}
              searchValue={searchInput}
              onSearchChange={setSearchInput}
              onPageChange={setPage}
              isLoading={isLoadingDashboard}
              hasAnyDataInDb={hasAnyDataInDb}
              onNavigateUpload={() => setActiveTab('upload')}
              onClearAllFilters={handleClearAllFiltersAndSearch}
            />
          </div>
        ) : (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                Carga de Datos e Historial ETL
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                Sube nuevas exportaciones de Oracle Cloud para ejecutar validación,
                limpieza y carga idempotente hacia el Data Mart.
              </p>
            </div>

            <UploadPanel
              onUploadComplete={handleUploadComplete}
              onNavigateDashboard={() => setActiveTab('dashboard')}
            />

            <EtlHistoryTable
              runs={etlRuns}
              isLoading={isLoadingRuns}
              onRefresh={() => {
                void fetchEtlRuns()
              }}
            />
          </div>
        )}
      </main>
    </div>
  )
}
