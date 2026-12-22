import {
  Activity,
  Banknote,
  CheckCircle2,
  DollarSign,
  Layers,
  XCircle,
} from 'lucide-react'
import { formatCurrency, formatDateTime } from '../services/apiClient'
import type { EtlRunItem, KpisResponse } from '../types/api'

interface KpiCardsProps {
  kpis: KpisResponse | null
  latestRun: EtlRunItem | null
  isLoading: boolean
}

export function KpiCards({ kpis, latestRun, isLoading }: KpiCardsProps) {
  const penTotals = kpis?.totales_por_moneda.find((t) => t.moneda === 'PEN')
  const usdTotals = kpis?.totales_por_moneda.find((t) => t.moneda === 'USD')

  if (isLoading && !kpis) {
    return (
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="h-36 animate-pulse rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
          />
        ))}
      </section>
    )
  }

  return (
    <section
      aria-label="Indicadores clave de rendimiento"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
    >
      {/* 1. Total Transacciones */}
      <article
        id="kpi-total-transacciones"
        className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:shadow-sm"
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Total Transacciones
          </span>
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
            <Layers className="h-4 w-4" />
          </div>
        </div>
        <div className="mt-3">
          <p className="text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
            {kpis?.total_transacciones ?? 0}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
            {penTotals?.cantidad ?? 0} en PEN · {usdTotals?.cantidad ?? 0} en USD
          </p>
        </div>
      </article>

      {/* 2. Total PEN (separado financieramente) */}
      <article
        id="kpi-total-pen"
        className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:shadow-sm"
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-teal-700">
            Total PEN (Soles)
          </span>
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
            <Banknote className="h-4 w-4" />
          </div>
        </div>
        <div className="mt-3">
          <p className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums sm:text-[26px]">
            {formatCurrency(penTotals?.monto_total ?? 0, 'PEN')}
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-500 tabular-nums">
            <span>Neto: {formatCurrency(penTotals?.monto_neto ?? 0, 'PEN')}</span>
            <span>IGV: {formatCurrency(penTotals?.igv ?? 0, 'PEN')}</span>
          </div>
        </div>
      </article>

      {/* 3. Total USD (separado financieramente) */}
      <article
        id="kpi-total-usd"
        className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:shadow-sm"
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-blue-700">
            Total USD (Dólares)
          </span>
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
            <DollarSign className="h-4 w-4" />
          </div>
        </div>
        <div className="mt-3">
          <p className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums sm:text-[26px]">
            {formatCurrency(usdTotals?.monto_total ?? 0, 'USD')}
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-500 tabular-nums">
            <span>Neto: {formatCurrency(usdTotals?.monto_neto ?? 0, 'USD')}</span>
            <span>IGV: {formatCurrency(usdTotals?.igv ?? 0, 'USD')}</span>
          </div>
        </div>
      </article>

      {/* 4. Última Carga ETL */}
      <article
        id="kpi-ultima-carga"
        className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:shadow-sm"
      >
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Última Carga ETL
          </span>
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
            <Activity className="h-4 w-4" />
          </div>
        </div>
        {latestRun ? (
          <div className="mt-3">
            <div className="flex items-center gap-2">
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold ${
                  latestRun.estado === 'OK'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : 'border-rose-200 bg-rose-50 text-rose-700'
                }`}
              >
                {latestRun.estado === 'OK' ? (
                  <CheckCircle2 className="h-3 w-3" />
                ) : (
                  <XCircle className="h-3 w-3" />
                )}
                {latestRun.estado}
              </span>
              <span className="truncate font-mono text-xs text-slate-600">
                {latestRun.nombre_archivo}
              </span>
            </div>
            <p className="mt-2 text-xs font-medium text-slate-700 tabular-nums">
              {formatDateTime(latestRun.fecha_ejecucion)}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
              {latestRun.filas_cargadas} cargadas · {latestRun.duplicados_eliminados}{' '}
              dup.
            </p>
          </div>
        ) : (
          <div className="mt-3">
            <p className="text-base font-semibold text-slate-400">Sin cargas</p>
            <p className="mt-1 text-xs text-slate-500">
              Importa un CSV/Excel en Cargar Datos
            </p>
          </div>
        )}
      </article>
    </section>
  )
}
