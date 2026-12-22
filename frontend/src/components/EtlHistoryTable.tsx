import {
  CheckCircle2,
  Clock,
  RefreshCw,
  XCircle,
} from 'lucide-react'
import { formatDateTime } from '../services/apiClient'
import type { EtlRunItem } from '../types/api'

interface EtlHistoryTableProps {
  runs: EtlRunItem[]
  isLoading: boolean
  onRefresh: () => void
}

export function EtlHistoryTable({
  runs,
  isLoading,
  onRefresh,
}: EtlHistoryTableProps) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Historial de Ejecuciones ETL
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Auditoría en tiempo real de cargas exitosas y errores controlados desde{' '}
            <span className="font-mono text-xs text-slate-700">/api/v1/etl-runs</span>.
          </p>
        </div>
        <button
          id="btn-refresh-runs"
          type="button"
          onClick={onRefresh}
          disabled={isLoading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          Actualizar
        </button>
      </div>

      {runs.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/60 py-10 text-center">
          <Clock className="mb-2 h-8 w-8 text-slate-400" />
          <p className="text-sm font-medium text-slate-700">
            Aún no hay ejecuciones registradas
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Sube tu primer archivo de Oracle Cloud para visualizar la auditoría ETL.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table id="etl-history-table" className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-3 py-3">Run</th>
                <th className="px-3 py-3">Fecha y Hora</th>
                <th className="px-3 py-3">Archivo</th>
                <th className="px-3 py-3 text-right">Leídas</th>
                <th className="px-3 py-3 text-right">Cargadas</th>
                <th className="px-3 py-3 text-right">Duplicados</th>
                <th className="px-3 py-3">Estado</th>
                <th className="px-3 py-3">Detalle de Error</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {runs.map((run) => {
                const isOk = run.estado === 'OK'
                return (
                  <tr key={run.id} className="transition-colors hover:bg-slate-50/80">
                    <td className="whitespace-nowrap px-3 py-3 font-mono text-xs font-semibold text-slate-600 tabular-nums">
                      #{run.id}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-xs text-slate-600 tabular-nums">
                      {formatDateTime(run.fecha_ejecucion)}
                    </td>
                    <td className="max-w-[220px] truncate px-3 py-3 font-mono text-xs font-medium text-slate-800">
                      {run.nombre_archivo}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-right text-xs font-medium text-slate-700 tabular-nums">
                      {run.filas_leidas}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-right text-xs font-semibold text-slate-900 tabular-nums">
                      {run.filas_cargadas}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-right text-xs font-medium text-amber-700 tabular-nums">
                      {run.duplicados_eliminados}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                          isOk
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                            : 'border-rose-200 bg-rose-50 text-rose-700'
                        }`}
                      >
                        {isOk ? (
                          <CheckCircle2 className="h-3 w-3" />
                        ) : (
                          <XCircle className="h-3 w-3" />
                        )}
                        {run.estado}
                      </span>
                    </td>
                    <td className="max-w-xs px-3 py-3 text-xs text-rose-700">
                      {run.detalle_error ? (
                        <span className="line-clamp-2" title={run.detalle_error}>
                          {run.detalle_error}
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
