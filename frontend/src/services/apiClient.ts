import type {
  DashboardFilters,
  EtlRunItem,
  HealthResponse,
  KpisResponse,
  PaginatedTransaccionesResponse,
  TransaccionesQueryParams,
  UploadResponse,
} from '../types/api'

const RAW_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.trim() || 'http://localhost:8000/api/v1'

export const API_BASE_URL = RAW_BASE_URL.replace(/\/+$/, '')

export class ApiError extends Error {
  status: number
  detail: string

  constructor(status: number, detail: string) {
    super(detail)
    this.name = 'ApiError'
    this.status = status
    this.detail = detail
  }
}

async function parseResponse<T>(response: Response): Promise<T> {
  const contentType = response.headers.get('content-type') || ''
  const isJson = contentType.includes('application/json')

  if (!response.ok) {
    let detail = `Error HTTP ${response.status}`
    if (isJson) {
      try {
        const body = (await response.json()) as { detail?: unknown }
        if (typeof body.detail === 'string') {
          detail = body.detail
        } else if (Array.isArray(body.detail)) {
          detail = body.detail
            .map((item) =>
              typeof item === 'object' && item !== null && 'msg' in item
                ? String((item as { msg: unknown }).msg)
                : String(item),
            )
            .join('; ')
        }
      } catch {
        // Mantener mensaje HTTP genérico si el cuerpo no es JSON válido
      }
    } else {
      const text = await response.text().catch(() => '')
      if (text) detail = text
    }
    throw new ApiError(response.status, detail)
  }

  return (await response.json()) as T
}

function buildQueryString(params: Record<string, string | number | undefined>): string {
  const searchParams = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') {
      searchParams.set(key, String(value))
    }
  }
  const query = searchParams.toString()
  return query ? `?${query}` : ''
}

export async function getHealth(): Promise<HealthResponse> {
  const response = await fetch(`${API_BASE_URL}/health`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  })
  return parseResponse<HealthResponse>(response)
}

export async function uploadFile(file: File, skiprows = 0): Promise<UploadResponse> {
  const formData = new FormData()
  formData.append('file', file)
  formData.append('skiprows', String(Math.max(0, Math.floor(skiprows))))

  const response = await fetch(`${API_BASE_URL}/upload`, {
    method: 'POST',
    body: formData,
  })
  return parseResponse<UploadResponse>(response)
}

export async function getKpis(
  filters: Partial<DashboardFilters> = {},
): Promise<KpisResponse> {
  const query = buildQueryString({
    area: filters.area,
    estado: filters.estado,
    moneda: filters.moneda,
    mes: filters.mes,
  })
  const response = await fetch(`${API_BASE_URL}/kpis${query}`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  })
  return parseResponse<KpisResponse>(response)
}

export async function getTransacciones(
  params: TransaccionesQueryParams = {},
): Promise<PaginatedTransaccionesResponse> {
  const query = buildQueryString({
    area: params.area,
    estado: params.estado,
    moneda: params.moneda,
    mes: params.mes,
    search: params.search?.trim(),
    page: params.page ?? 1,
    page_size: params.page_size ?? 10,
  })
  const response = await fetch(`${API_BASE_URL}/transacciones${query}`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  })
  return parseResponse<PaginatedTransaccionesResponse>(response)
}

export async function getEtlRuns(limit = 20): Promise<EtlRunItem[]> {
  const query = buildQueryString({ limit })
  const response = await fetch(`${API_BASE_URL}/etl-runs${query}`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  })
  return parseResponse<EtlRunItem[]>(response)
}

export function formatCurrency(amount: number, moneda: string): string {
  const formattedNumber = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)

  if (moneda === 'PEN') return `S/ ${formattedNumber}`
  if (moneda === 'USD') return `$ ${formattedNumber}`
  return `${moneda} ${formattedNumber}`
}

export function formatDateTime(isoString: string): string {
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return isoString
  return new Intl.DateTimeFormat('es-PE', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

export function formatDateShort(isoString: string): string {
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return isoString
  return new Intl.DateTimeFormat('es-PE', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)
}
