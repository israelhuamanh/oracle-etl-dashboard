import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, ExternalLink } from 'lucide-react'
import { onAuthStateChanged, type User } from 'firebase/auth'
import {
  collection,
  onSnapshot,
  query,
  where,
  type Unsubscribe,
} from 'firebase/firestore'
import { ChartsSection } from './components/ChartsSection'
import { EtlHistoryTable } from './components/EtlHistoryTable'
import { FilterBar } from './components/FilterBar'
import { KpiCards } from './components/KpiCards'
import { Navbar } from './components/Navbar'
import { TransactionsTable } from './components/TransactionsTable'
import { UploadPanel } from './components/UploadPanel'
import {
  computeKpisFromTransactions,
  filterAndPaginateTransactions,
} from './services/etlService'
import {
  auth,
  AuthPopupFallbackError,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
} from './services/firebase'
import type {
  ActiveTab,
  DashboardFilters,
  EtlRunItem,
  TransaccionItem,
} from './types/api'

const INITIAL_FILTERS: DashboardFilters = {
  area: '',
  estado: '',
  moneda: '',
  mes: '',
}

const PAGE_SIZE = 10

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard')
  const [user, setUser] = useState<User | null>(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [authBannerError, setAuthBannerError] = useState<{
    message: string
    standaloneUrl?: string
  } | null>(null)

  const [filters, setFilters] = useState<DashboardFilters>(INITIAL_FILTERS)
  const [searchInput, setSearchInput] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [page, setPage] = useState(1)

  const [allTransactions, setAllTransactions] = useState<TransaccionItem[]>([])
  const [etlRuns, setEtlRuns] = useState<EtlRunItem[]>([])
  const [isLoadingData, setIsLoadingData] = useState(false)

  // Debounce de 300ms para el buscador de transacciones
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput)
      setPage(1)
    }, 300)
    return () => window.clearTimeout(timer)
  }, [searchInput])

  // Suscripción a autenticación y listeners protegidos de Firestore (ownerId == user.uid)
  useEffect(() => {
    let unsubTx: Unsubscribe | null = null
    let unsubRuns: Unsubscribe | null = null

    const unsubAuth = onAuthStateChanged(auth, (currentUser) => {
      unsubTx?.()
      unsubRuns?.()
      unsubTx = null
      unsubRuns = null

      setUser(currentUser)
      setAuthLoading(false)

      if (!currentUser) {
        setAllTransactions([])
        setEtlRuns([])
        setIsLoadingData(false)
        return
      }

      setAuthBannerError(null)
      setIsLoadingData(true)

      const txQuery = query(
        collection(db, 'transacciones'),
        where('ownerId', '==', currentUser.uid),
      )
      unsubTx = onSnapshot(
        txQuery,
        (snapshot) => {
          const items: TransaccionItem[] = snapshot.docs.map((docSnap) => {
            const d = docSnap.data()
            return {
              id_transaccion: String(d.id_transaccion ?? ''),
              fecha_emision: String(d.fecha_emision ?? ''),
              area: String(d.area ?? ''),
              centro_costo: String(d.centro_costo ?? 'SIN_ASIGNAR'),
              proveedor: String(d.proveedor ?? 'SIN_ASIGNAR'),
              descripcion: d.descripcion ? String(d.descripcion) : null,
              estado: String(d.estado ?? ''),
              moneda: String(d.moneda ?? ''),
              monto_neto: Number(d.monto_neto ?? 0),
              igv: Number(d.igv ?? 0),
              monto_total: Number(d.monto_total ?? 0),
              usuario_crea: d.usuario_crea ? String(d.usuario_crea) : null,
            }
          })
          setAllTransactions(items)
          setIsLoadingData(false)
        },
        (err) => {
          setIsLoadingData(false)
          handleFirestoreError(err, OperationType.LIST, 'transacciones')
        },
      )

      const runsQuery = query(
        collection(db, 'etl_runs'),
        where('ownerId', '==', currentUser.uid),
      )
      unsubRuns = onSnapshot(
        runsQuery,
        (snapshot) => {
          const runs: EtlRunItem[] = snapshot.docs
            .map((docSnap) => {
              const d = docSnap.data()
              return {
                id: Number(d.run_number ?? 0),
                nombre_archivo: String(d.nombre_archivo ?? ''),
                fecha_ejecucion: String(d.fecha_ejecucion ?? ''),
                filas_leidas: Number(d.filas_leidas ?? 0),
                filas_cargadas: Number(d.filas_cargadas ?? 0),
                duplicados_eliminados: Number(d.duplicados_eliminados ?? 0),
                estado: String(d.estado ?? 'OK'),
                detalle_error: d.detalle_error ? String(d.detalle_error) : null,
              }
            })
            .sort(
              (a, b) =>
                b.fecha_ejecucion.localeCompare(a.fecha_ejecucion) || b.id - a.id,
            )
          setEtlRuns(runs)
        },
        (err) => {
          handleFirestoreError(err, OperationType.LIST, 'etl_runs')
        },
      )
    })

    return () => {
      unsubAuth()
      unsubTx?.()
      unsubRuns?.()
    }
  }, [])

  const kpis = useMemo(
    () => computeKpisFromTransactions(allTransactions, filters),
    [allTransactions, filters],
  )

  const paginatedTransactions = useMemo(
    () =>
      filterAndPaginateTransactions(
        allTransactions,
        filters,
        debouncedSearch,
        page,
        PAGE_SIZE,
      ),
    [allTransactions, filters, debouncedSearch, page],
  )

  const handleSignIn = async () => {
    setAuthBannerError(null)
    try {
      await signInWithGoogle()
    } catch (err) {
      if (err instanceof AuthPopupFallbackError) {
        setAuthBannerError({
          message: err.message,
          standaloneUrl: err.standaloneUrl,
        })
      } else if (err instanceof Error) {
        setAuthBannerError({ message: err.message })
      }
    }
  }

  const handleSignOut = async () => {
    setAuthBannerError(null)
    await signOutUser()
  }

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

  const hasAnyDataInDb = allTransactions.length > 0
  const latestRun = etlRuns.length > 0 ? etlRuns[0] : null
  const nextRunNumber =
    etlRuns.reduce((max, run) => (run.id > max ? run.id : max), 0) + 1

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Navbar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        user={user}
        authLoading={authLoading}
        onSignIn={() => {
          void handleSignIn()
        }}
        onSignOut={() => {
          void handleSignOut()
        }}
      />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        {authBannerError && (
          <div
            role="alert"
            className="mb-6 flex flex-wrap items-start justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
              <div>
                <p className="font-semibold">Inicio de sesión requerido</p>
                <p className="mt-0.5 text-xs text-amber-800">
                  {authBannerError.message}
                </p>
              </div>
            </div>
            {authBannerError.standaloneUrl && (
              <a
                href={authBannerError.standaloneUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
              >
                Open in Browser to Sign In
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        )}

        {activeTab === 'dashboard' ? (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                Dashboard Financiero Oracle Cloud
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                Indicadores consolidados en tiempo real con separación estricta de
                monedas PEN y USD.
              </p>
            </div>

            <FilterBar
              filters={filters}
              availableFilters={kpis.filtros_disponibles}
              onChangeFilter={handleChangeFilter}
              onResetFilters={handleResetFilters}
              isLoading={isLoadingData}
            />

            <KpiCards
              kpis={kpis}
              latestRun={latestRun}
              isLoading={isLoadingData}
            />

            <ChartsSection
              kpis={kpis}
              selectedCurrencyFilter={filters.moneda}
            />

            <TransactionsTable
              data={paginatedTransactions}
              searchValue={searchInput}
              onSearchChange={setSearchInput}
              onPageChange={setPage}
              isLoading={isLoadingData}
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
                Sube nuevas exportaciones de Oracle Cloud para validar, limpiar y
                actualizar tus reportes sin duplicados.
              </p>
            </div>

            <UploadPanel
              nextRunNumber={nextRunNumber}
              onNavigateDashboard={() => setActiveTab('dashboard')}
            />

            <EtlHistoryTable runs={etlRuns} />
          </div>
        )}
      </main>
    </div>
  )
}
