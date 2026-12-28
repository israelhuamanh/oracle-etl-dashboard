import { useEffect, useMemo, useState } from 'react'
import { Loader2 } from 'lucide-react'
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
import { LoginScreen } from './components/LoginScreen'
import { Navbar } from './components/Navbar'
import { TransactionsTable } from './components/TransactionsTable'
import { UploadPanel } from './components/UploadPanel'
import { buildSampleCsvFile } from './services/demoData'
import {
  clearUserTransactions,
  computeKpisFromTransactions,
  filterAndPaginateTransactions,
  processAndUploadFile,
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
  const [isSigningIn, setIsSigningIn] = useState(false)
  const [isLoadingDemo, setIsLoadingDemo] = useState(false)
  const [authError, setAuthError] = useState<{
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
        setFilters(INITIAL_FILTERS)
        setSearchInput('')
        setDebouncedSearch('')
        setPage(1)
        setActiveTab('dashboard')
        setIsLoadingData(false)
        return
      }

      setAuthError(null)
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
    if (isSigningIn) return
    setAuthError(null)
    setIsSigningIn(true)
    try {
      await signInWithGoogle()
    } catch (err) {
      if (err instanceof AuthPopupFallbackError) {
        setAuthError({
          message: err.message,
          standaloneUrl: err.standaloneUrl,
        })
      } else if (err instanceof Error) {
        setAuthError({ message: err.message })
      }
    } finally {
      setIsSigningIn(false)
    }
  }

  const handleSignOut = async () => {
    setAuthError(null)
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

  const nextRunNumber =
    etlRuns.reduce((max, run) => (run.id > max ? run.id : max), 0) + 1

  const handleLoadDemoDataFromDashboard = async () => {
    if (!user || isLoadingDemo) return
    setIsLoadingDemo(true)
    try {
      const sampleFile = buildSampleCsvFile()
      await processAndUploadFile(sampleFile, 0, user.uid, nextRunNumber)
    } finally {
      setIsLoadingDemo(false)
    }
  }

  const handleClearUserData = async () => {
    if (!user) return
    await clearUserTransactions(
      user.uid,
      allTransactions.map((t) => t.id_transaccion),
    )
    handleClearAllFiltersAndSearch()
  }

  // 1. Verificación inicial de sesión sin parpadeo del contenido privado
  if (authLoading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 text-slate-600">
        <Loader2 className="h-7 w-7 animate-spin text-slate-700" />
        <p className="mt-3 text-sm font-medium">Verificando sesión...</p>
      </div>
    )
  }

  // 2. Pantalla obligatoria de login antes de acceder al dashboard y carga de archivos
  if (!user) {
    return (
      <LoginScreen
        isSigningIn={isSigningIn}
        error={authError}
        onSignIn={() => {
          void handleSignIn()
        }}
      />
    )
  }

  const hasAnyDataInDb = allTransactions.length > 0
  const latestRun = etlRuns.length > 0 ? etlRuns[0] : null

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
              onLoadDemoData={() => {
                void handleLoadDemoDataFromDashboard()
              }}
              isLoadingDemo={isLoadingDemo}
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
              hasExistingData={hasAnyDataInDb}
              onClearData={handleClearUserData}
              onNavigateDashboard={() => setActiveTab('dashboard')}
            />

            <EtlHistoryTable runs={etlRuns} />
          </div>
        )}
      </main>
    </div>
  )
}
