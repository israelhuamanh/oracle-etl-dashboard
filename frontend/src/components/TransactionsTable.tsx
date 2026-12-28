import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileSearch,
  Loader2,
  Search,
  Sparkles,
  UploadCloud,
  X,
} from 'lucide-react'
import { formatCurrency, formatDateShort } from '../services/apiClient'
import { downloadSampleCsvFile } from '../services/demoData'
import type { PaginatedTransaccionesResponse } from '../types/api'

interface TransactionsTableProps {
  data: PaginatedTransaccionesResponse | null
  searchValue: string
  onSearchChange: (value: string) => void
  onPageChange: (page: number) => void
  isLoading: boolean
  hasAnyDataInDb: boolean
  onNavigateUpload: () => void
  onClearAllFilters: () => void
  onLoadDemoData: () => void
  isLoadingDemo?: boolean
}

const STATUS_BADGE_CLASSES: Record<string, string> = {
  APROBADO: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  PENDIENTE: 'border-amber-200 bg-amber-50 text-amber-700',
  EN_REVISION: 'border-blue-200 bg-blue-50 text-blue-700',
  ANULADO: 'border-rose-200 bg-rose-50 text-rose-700',
}

export function TransactionsTable({
  data,
  searchValue,
  onSearchChange,
  onPageChange,
  isLoading,
  hasAnyDataInDb,
  onNavigateUpload,
  onClearAllFilters,
  onLoadDemoData,
  isLoadingDemo = false,
}: TransactionsTableProps) {
  const items = data?.items ?? []
  const total = data?.total ?? 0
  const page = data?.page ?? 1
  const totalPages = data?.total_pages ?? 0

  return (
    <section
      aria-label="Detalle de transacciones"
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6"
    >
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            Detalle de Transacciones
          </h3>
          <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
            {total} registro{total === 1 ? '' : 's'} encontrado
            {total === 1 ? '' : 's'} (ordenados por fecha de emisión descendente)
          </p>
        </div>

        {/* Buscador en tiempo real */}
        <div className="relative w-full sm:w-80">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            id="search-transacciones"
            type="text"
            value={searchValue}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Buscar ID, proveedor o descripción..."
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-9 text-sm text-slate-800 placeholder-slate-400 shadow-2xs transition focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
          {searchValue && (
            <button
              id="btn-clear-search"
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Limpiar búsqueda"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-600"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Estado vacío sin datos en BD */}
      {!isLoading && !hasAnyDataInDb && total === 0 ? (
        <div
          id="empty-state-no-data"
          className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-6 py-12 text-center"
        >
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-blue-600">
            <UploadCloud className="h-6 w-6" />
          </div>
          <h4 className="text-sm font-semibold text-slate-900">
            Todavía no hay transacciones cargadas
          </h4>
          <p className="mt-1 max-w-md text-xs text-slate-500">
            Prueba el dashboard al instante con el dataset de demostración en 1 clic, o
            sube tu propio reporte exportado desde Oracle Cloud (
            <span className="font-mono text-slate-700">.csv</span> /{' '}
            <span className="font-mono text-slate-700">.xlsx</span>).
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <button
              id="btn-empty-load-demo"
              type="button"
              disabled={isLoadingDemo}
              onClick={onLoadDemoData}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isLoadingDemo ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Cargando ejemplo...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Probar con datos de ejemplo (1 clic)
                </>
              )}
            </button>
            <button
              id="btn-empty-go-upload"
              type="button"
              onClick={onNavigateUpload}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50"
            >
              <UploadCloud className="h-4 w-4" />
              Ir a Cargar Datos
            </button>
            <button
              id="btn-empty-download-sample"
              type="button"
              onClick={downloadSampleCsvFile}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
            >
              <Download className="h-3.5 w-3.5" />
              Descargar CSV de muestra
            </button>
          </div>
        </div>
      ) : !isLoading && items.length === 0 ? (
        /* Estado vacío por filtros */
        <div
          id="empty-state-filtered"
          className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-6 py-10 text-center"
        >
          <FileSearch className="mb-2 h-8 w-8 text-slate-400" />
          <p className="text-sm font-medium text-slate-800">
            No se encontraron transacciones con los filtros actuales
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Ajusta los criterios seleccionados o limpia la búsqueda para ver todos los
            registros.
          </p>
          <button
            type="button"
            onClick={onClearAllFilters}
            className="mt-3 rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
          >
            Restablecer filtros y búsqueda
          </button>
        </div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table
              id="transactions-table"
              className="w-full border-collapse text-left text-sm"
            >
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-3 py-3">ID</th>
                  <th className="px-3 py-3">Fecha</th>
                  <th className="px-3 py-3">Área</th>
                  <th className="px-3 py-3">Centro Costo</th>
                  <th className="px-3 py-3">Proveedor</th>
                  <th className="px-3 py-3">Descripción</th>
                  <th className="px-3 py-3">Estado</th>
                  <th className="px-3 py-3">Moneda</th>
                  <th className="px-3 py-3 text-right">Monto Total</th>
                </tr>
              </thead>
              <tbody
                className={`divide-y divide-slate-100 transition-opacity ${
                  isLoading ? 'opacity-60' : 'opacity-100'
                }`}
              >
                {items.map((tx) => {
                  const badgeClass =
                    STATUS_BADGE_CLASSES[tx.estado] ??
                    'border-slate-200 bg-slate-100 text-slate-700'
                  const isMissingCC = tx.centro_costo === 'SIN_ASIGNAR'
                  const isMissingProv = tx.proveedor === 'SIN_ASIGNAR'

                  return (
                    <tr
                      key={tx.id_transaccion}
                      className="transition-colors hover:bg-slate-50/80"
                    >
                      <td className="whitespace-nowrap px-3 py-3 font-mono text-xs font-semibold text-slate-900">
                        {tx.id_transaccion}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-xs text-slate-600 tabular-nums">
                        {formatDateShort(tx.fecha_emision)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-xs font-medium text-slate-800">
                        {tx.area}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-xs">
                        <span
                          className={
                            isMissingCC
                              ? 'rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-500'
                              : 'font-mono text-slate-700'
                          }
                        >
                          {tx.centro_costo}
                        </span>
                      </td>
                      <td className="max-w-[190px] truncate px-3 py-3 text-xs text-slate-800">
                        <span
                          title={tx.proveedor}
                          className={
                            isMissingProv
                              ? 'rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-500'
                              : ''
                          }
                        >
                          {tx.proveedor}
                        </span>
                      </td>
                      <td className="max-w-[240px] truncate px-3 py-3 text-xs text-slate-600">
                        <span title={tx.descripcion ?? ''}>
                          {tx.descripcion || '—'}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${badgeClass}`}
                        >
                          {tx.estado}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3">
                        <span
                          className={`inline-flex items-center rounded-md px-2 py-0.5 font-mono text-[11px] font-semibold ${
                            tx.moneda === 'PEN'
                              ? 'bg-teal-50 text-teal-700'
                              : 'bg-blue-50 text-blue-700'
                          }`}
                        >
                          {tx.moneda}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-right text-xs font-semibold text-slate-900 tabular-nums">
                        {formatCurrency(tx.monto_total, tx.moneda)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {/* Paginación */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <p
              id="pagination-indicator"
              className="text-xs font-medium text-slate-500 tabular-nums"
            >
              Página {totalPages > 0 ? page : 0} de {totalPages} · {total} registro
              {total === 1 ? '' : 's'}
            </p>
            <div className="flex items-center gap-2">
              <button
                id="btn-page-prev"
                type="button"
                disabled={page <= 1 || isLoading}
                onClick={() => onPageChange(page - 1)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Anterior
              </button>
              <button
                id="btn-page-next"
                type="button"
                disabled={page >= totalPages || isLoading}
                onClick={() => onPageChange(page + 1)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
              >
                Siguiente
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  )
}
