import { Filter, RotateCcw } from 'lucide-react'
import type { AvailableFilters, DashboardFilters } from '../types/api'

interface FilterBarProps {
  filters: DashboardFilters
  availableFilters: AvailableFilters
  onChangeFilter: (key: keyof DashboardFilters, value: string) => void
  onResetFilters: () => void
  isLoading?: boolean
}

export function FilterBar({
  filters,
  availableFilters,
  onChangeFilter,
  onResetFilters,
  isLoading = false,
}: FilterBarProps) {
  const activeCount = Object.values(filters).filter(Boolean).length

  return (
    <section
      aria-label="Filtros del dashboard"
      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5"
    >
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Filter className="h-4 w-4 text-slate-500" />
          <h2 className="text-sm font-semibold text-slate-800">
            Filtros de Análisis
          </h2>
          {activeCount > 0 && (
            <span className="inline-flex items-center rounded-full bg-blue-50 px-2 py-0.5 text-xs font-semibold text-blue-700">
              {activeCount} activo{activeCount > 1 ? 's' : ''}
            </span>
          )}
        </div>

        <button
          id="btn-clear-filters"
          type="button"
          onClick={onResetFilters}
          disabled={activeCount === 0 || isLoading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Limpiar filtros
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {/* Área */}
        <div>
          <label
            htmlFor="filter-area"
            className="mb-1 block text-xs font-medium text-slate-600"
          >
            Área
          </label>
          <select
            id="filter-area"
            value={filters.area}
            onChange={(e) => onChangeFilter('area', e.target.value)}
            disabled={isLoading}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 shadow-2xs transition focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:bg-slate-50"
          >
            <option value="">Todas las áreas</option>
            {availableFilters.areas.map((area) => (
              <option key={area} value={area}>
                {area}
              </option>
            ))}
          </select>
        </div>

        {/* Estado */}
        <div>
          <label
            htmlFor="filter-estado"
            className="mb-1 block text-xs font-medium text-slate-600"
          >
            Estado
          </label>
          <select
            id="filter-estado"
            value={filters.estado}
            onChange={(e) => onChangeFilter('estado', e.target.value)}
            disabled={isLoading}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 shadow-2xs transition focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:bg-slate-50"
          >
            <option value="">Todos los estados</option>
            {availableFilters.estados.map((estado) => (
              <option key={estado} value={estado}>
                {estado}
              </option>
            ))}
          </select>
        </div>

        {/* Moneda */}
        <div>
          <label
            htmlFor="filter-moneda"
            className="mb-1 block text-xs font-medium text-slate-600"
          >
            Moneda
          </label>
          <select
            id="filter-moneda"
            value={filters.moneda}
            onChange={(e) => onChangeFilter('moneda', e.target.value)}
            disabled={isLoading}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 shadow-2xs transition focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:bg-slate-50"
          >
            <option value="">Todas las monedas</option>
            {availableFilters.monedas.map((moneda) => (
              <option key={moneda} value={moneda}>
                {moneda}
              </option>
            ))}
          </select>
        </div>

        {/* Mes */}
        <div>
          <label
            htmlFor="filter-mes"
            className="mb-1 block text-xs font-medium text-slate-600"
          >
            Mes
          </label>
          <select
            id="filter-mes"
            value={filters.mes}
            onChange={(e) => onChangeFilter('mes', e.target.value)}
            disabled={isLoading}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 shadow-2xs transition focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:bg-slate-50"
          >
            <option value="">Todos los meses</option>
            {availableFilters.meses.map((mes) => (
              <option key={mes} value={mes}>
                {mes}
              </option>
            ))}
          </select>
        </div>
      </div>
    </section>
  )
}
