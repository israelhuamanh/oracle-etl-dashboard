import { useMemo, useState } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { formatCurrency } from '../services/apiClient'
import type { KpisResponse } from '../types/api'

interface ChartsSectionProps {
  kpis: KpisResponse | null
  selectedCurrencyFilter: string
}

const STATUS_COLORS: Record<string, string> = {
  APROBADO: '#10b981',
  PENDIENTE: '#f59e0b',
  EN_REVISION: '#3b82f6',
  ANULADO: '#ef4444',
}

const DEFAULT_STATUS_COLOR = '#64748b'

type AreaCurrencyView = 'ALL' | 'PEN' | 'USD'

export function ChartsSection({
  kpis,
  selectedCurrencyFilter,
}: ChartsSectionProps) {
  const [areaView, setAreaView] = useState<AreaCurrencyView>('ALL')

  const effectiveAreaView: AreaCurrencyView =
    selectedCurrencyFilter === 'PEN'
      ? 'PEN'
      : selectedCurrencyFilter === 'USD'
        ? 'USD'
        : areaView

  // Pivotear por_area manteniendo PEN y USD en series separadas (nunca sumadas)
  const areaChartData = useMemo(() => {
    if (!kpis) return []
    const map = new Map<string, { area: string; PEN: number; USD: number }>()
    for (const item of kpis.por_area) {
      const current = map.get(item.area) ?? { area: item.area, PEN: 0, USD: 0 }
      if (item.moneda === 'PEN') current.PEN = item.monto_total
      if (item.moneda === 'USD') current.USD = item.monto_total
      map.set(item.area, current)
    }
    return Array.from(map.values()).filter((row) => {
      if (effectiveAreaView === 'PEN') return row.PEN > 0
      if (effectiveAreaView === 'USD') return row.USD > 0
      return true
    })
  }, [kpis, effectiveAreaView])

  // Pivotear por_mes manteniendo PEN y USD en series separadas
  const monthChartData = useMemo(() => {
    if (!kpis) return []
    const map = new Map<string, { mes: string; PEN: number; USD: number }>()
    for (const item of kpis.por_mes) {
      const current = map.get(item.mes) ?? { mes: item.mes, PEN: 0, USD: 0 }
      if (item.moneda === 'PEN') current.PEN = item.monto_total
      if (item.moneda === 'USD') current.USD = item.monto_total
      map.set(item.mes, current)
    }
    return Array.from(map.values()).sort((a, b) => a.mes.localeCompare(b.mes))
  }, [kpis])

  const statusChartData = useMemo(() => {
    if (!kpis) return []
    return kpis.por_estado.map((item) => ({
      ...item,
      color: STATUS_COLORS[item.estado] ?? DEFAULT_STATUS_COLOR,
    }))
  }, [kpis])

  const totalEstadoCount = statusChartData.reduce((acc, s) => acc + s.cantidad, 0)

  if (!kpis || kpis.total_transacciones === 0) {
    return null
  }

  return (
    <section
      aria-label="Visualizaciones analíticas"
      className="grid grid-cols-1 gap-5 lg:grid-cols-12"
    >
      {/* 1. Gráfico de Barras — Monto por Área */}
      <article
        id="chart-monto-area"
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-7"
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Monto Total por Área
            </h3>
            <p className="text-xs text-slate-500">
              Comparativa por área separando PEN y USD (sin mezclar monedas)
            </p>
          </div>

          {!selectedCurrencyFilter && (
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100/80 p-0.5 text-xs font-medium">
              {(['ALL', 'PEN', 'USD'] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setAreaView(option)}
                  className={`rounded-md px-2.5 py-1 transition ${
                    areaView === option
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {option === 'ALL' ? 'Ambas' : option}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={areaChartData}
              margin={{ top: 8, right: 12, left: 4, bottom: 4 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis
                dataKey="area"
                tick={{ fontSize: 12, fill: '#475569' }}
                axisLine={{ stroke: '#cbd5e1' }}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 11, fill: '#64748b' }}
                axisLine={false}
                tickLine={false}
                width={64}
              />
              <Tooltip
                cursor={{ fill: '#f1f5f9' }}
                contentStyle={{
                  borderRadius: '12px',
                  border: '1px solid #e2e8f0',
                  boxShadow: '0 4px 12px rgba(15, 23, 42, 0.08)',
                  fontSize: '12px',
                }}
                formatter={(value, name) => {
                  const num = typeof value === 'number' ? value : Number(value ?? 0)
                  const currency = String(name ?? '')
                  return [formatCurrency(num, currency), `Total ${currency}`]
                }}
              />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              {(effectiveAreaView === 'ALL' || effectiveAreaView === 'PEN') && (
                <Bar
                  dataKey="PEN"
                  name="PEN"
                  fill="#0d9488"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={36}
                />
              )}
              {(effectiveAreaView === 'ALL' || effectiveAreaView === 'USD') && (
                <Bar
                  dataKey="USD"
                  name="USD"
                  fill="#2563eb"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={36}
                />
              )}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </article>

      {/* 2. Gráfico Dona — Distribución por Estado */}
      <article
        id="chart-distribucion-estado"
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5"
      >
        <div className="mb-4">
          <h3 className="text-sm font-semibold text-slate-900">
            Distribución por Estado
          </h3>
          <p className="text-xs text-slate-500">
            Cantidad de transacciones según flujo de aprobación
          </p>
        </div>

        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={statusChartData}
                dataKey="cantidad"
                nameKey="estado"
                cx="50%"
                cy="50%"
                innerRadius={56}
                outerRadius={86}
                paddingAngle={3}
              >
                {statusChartData.map((entry) => (
                  <Cell key={entry.estado} fill={entry.color} stroke="#ffffff" strokeWidth={2} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{
                  borderRadius: '12px',
                  border: '1px solid #e2e8f0',
                  boxShadow: '0 4px 12px rgba(15, 23, 42, 0.08)',
                  fontSize: '12px',
                }}
                formatter={(value, name) => [
                  `${value} transacciones`,
                  String(name ?? ''),
                ]}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>

        <div className="mt-2 grid grid-cols-2 gap-2">
          {statusChartData.map((item) => {
            const pct =
              totalEstadoCount > 0
                ? ((item.cantidad / totalEstadoCount) * 100).toFixed(1)
                : '0.0'
            return (
              <div
                key={item.estado}
                className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/70 px-2.5 py-1.5 text-xs"
              >
                <span className="flex items-center gap-1.5 font-medium text-slate-700">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: item.color }}
                  />
                  {item.estado}
                </span>
                <span className="font-semibold text-slate-900 tabular-nums">
                  {item.cantidad}{' '}
                  <span className="font-normal text-slate-400">({pct}%)</span>
                </span>
              </div>
            )
          })}
        </div>
      </article>

      {/* 3. Gráfico de Barras — Evolución Mensual por Moneda */}
      <article
        id="chart-evolucion-mensual"
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-12"
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Evolución Mensual por Moneda
            </h3>
            <p className="text-xs text-slate-500">
              Totales mensuales cronológicos en Soles (PEN) y Dólares (USD)
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-teal-600" />
              PEN (S/)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-blue-600" />
              USD ($)
            </span>
          </div>
        </div>

        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={monthChartData}
              margin={{ top: 8, right: 16, left: 4, bottom: 4 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis
                dataKey="mes"
                tick={{ fontSize: 12, fill: '#475569' }}
                axisLine={{ stroke: '#cbd5e1' }}
                tickLine={false}
              />
              <YAxis
                tick={{ fontSize: 11, fill: '#64748b' }}
                axisLine={false}
                tickLine={false}
                width={68}
              />
              <Tooltip
                cursor={{ fill: '#f1f5f9' }}
                contentStyle={{
                  borderRadius: '12px',
                  border: '1px solid #e2e8f0',
                  boxShadow: '0 4px 12px rgba(15, 23, 42, 0.08)',
                  fontSize: '12px',
                }}
                formatter={(value, name) => {
                  const num = typeof value === 'number' ? value : Number(value ?? 0)
                  const currency = String(name ?? '')
                  return [formatCurrency(num, currency), `Total ${currency}`]
                }}
              />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              {(!selectedCurrencyFilter || selectedCurrencyFilter === 'PEN') && (
                <Bar
                  dataKey="PEN"
                  name="PEN"
                  fill="#0d9488"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={56}
                />
              )}
              {(!selectedCurrencyFilter || selectedCurrencyFilter === 'USD') && (
                <Bar
                  dataKey="USD"
                  name="USD"
                  fill="#2563eb"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={56}
                />
              )}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </article>
    </section>
  )
}
