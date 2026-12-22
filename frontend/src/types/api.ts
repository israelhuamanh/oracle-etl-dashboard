export interface HealthResponse {
  status: string
  database: string
}

export interface UploadResponse {
  run_id: number
  nombre_archivo: string
  estado: string
  filas_leidas: number
  filas_cargadas: number
  duplicados_eliminados: number
  fecha_ejecucion: string
}

export interface EtlRunItem {
  id: number
  nombre_archivo: string
  fecha_ejecucion: string
  filas_leidas: number
  filas_cargadas: number
  duplicados_eliminados: number
  estado: 'OK' | 'ERROR' | string
  detalle_error: string | null
}

export interface CurrencyTotalItem {
  moneda: string
  cantidad: number
  monto_neto: number
  igv: number
  monto_total: number
}

export interface EstadoCountItem {
  estado: string
  cantidad: number
}

export interface AreaSummaryItem {
  area: string
  moneda: string
  cantidad: number
  monto_total: number
}

export interface MonthSummaryItem {
  mes: string
  moneda: string
  cantidad: number
  monto_total: number
}

export interface AvailableFilters {
  areas: string[]
  estados: string[]
  monedas: string[]
  meses: string[]
}

export interface KpisResponse {
  total_transacciones: number
  totales_por_moneda: CurrencyTotalItem[]
  por_estado: EstadoCountItem[]
  por_area: AreaSummaryItem[]
  por_mes: MonthSummaryItem[]
  filtros_disponibles: AvailableFilters
}

export interface TransaccionItem {
  id_transaccion: string
  fecha_emision: string
  area: string
  centro_costo: string
  proveedor: string
  descripcion: string | null
  estado: string
  moneda: string
  monto_neto: number
  igv: number
  monto_total: number
  usuario_crea: string | null
}

export interface PaginatedTransaccionesResponse {
  total: number
  page: number
  page_size: number
  total_pages: number
  items: TransaccionItem[]
}

export interface DashboardFilters {
  area: string
  estado: string
  moneda: string
  mes: string
}

export interface TransaccionesQueryParams extends Partial<DashboardFilters> {
  search?: string
  page?: number
  page_size?: number
}

export type ActiveTab = 'dashboard' | 'upload'
