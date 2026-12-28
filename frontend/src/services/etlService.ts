import {
  collection,
  doc,
  writeBatch,
} from 'firebase/firestore'
import * as XLSX from 'xlsx'
import type {
  AreaSummaryItem,
  CurrencyTotalItem,
  DashboardFilters,
  EstadoCountItem,
  KpisResponse,
  MonthSummaryItem,
  PaginatedTransaccionesResponse,
  TransaccionItem,
  UploadResponse,
} from '../types/api'
import { db, handleFirestoreError, OperationType } from './firebase'

export const SUPPORTED_EXTENSIONS = new Set(['.csv', '.xlsx', '.xls'])

export const REQUIRED_COLUMNS = [
  'ID_TRANSACCION',
  'FECHA_EMISION',
  'AREA',
  'CENTRO_COSTO',
  'PROVEEDOR',
  'DESCRIPCION',
  'ESTADO',
  'MONEDA',
  'MONTO_NETO',
  'IGV',
  'MONTO_TOTAL',
  'USUARIO_CREA',
] as const

const DEFAULT_MISSING_VALUE = 'SIN_ASIGNAR'

interface NormalizedTransactionRecord {
  ownerId: string
  id_transaccion: string
  fecha_emision: string
  mes: string
  area: string
  centro_costo: string
  proveedor: string
  descripcion: string
  estado: string
  moneda: string
  monto_neto: number
  igv: number
  monto_total: number
  usuario_crea: string
  updated_at: string
}

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

function cleanString(value: unknown): string {
  if (value === null || value === undefined) return ''
  return String(value).replace(/^\uFEFF/, '').trim()
}

function parseNumber2(value: unknown, columnName: string): number {
  const cleaned = cleanString(value).replace(/,/g, '')
  if (!cleaned) {
    throw new Error(`Valor numérico nulo en la columna '${columnName}'.`)
  }
  const num = Number(cleaned)
  if (!Number.isFinite(num)) {
    throw new Error(`Valor numérico inválido '${cleaned}' en la columna '${columnName}'.`)
  }
  return round2(num)
}

function parseFechaToIso(value: unknown): { iso: string; mes: string } {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    const iso = value.toISOString()
    return { iso, mes: iso.slice(0, 7) }
  }

  const raw = cleanString(value)
  if (!raw) {
    throw new Error("Se encontraron filas con 'fecha_emision' vacía o inválida.")
  }

  // Formato estándar Oracle CSV: "YYYY-MM-DD HH:MM:SS" o ISO
  const match = raw.match(
    /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?/,
  )
  if (match) {
    const [, y, m, d, hh = '00', mm = '00', ss = '00'] = match
    const iso = `${y}-${m}-${d}T${hh}:${mm}:${ss}`
    return { iso, mes: `${y}-${m}` }
  }

  const parsed = new Date(raw)
  if (Number.isNaN(parsed.getTime())) {
    throw new Error(`Error al convertir 'fecha_emision' ('${raw}') a fecha válida.`)
  }
  const iso = parsed.toISOString()
  return { iso, mes: iso.slice(0, 7) }
}

function parseCsvLine(line: string): string[] {
  const result: string[] = []
  let current = ''
  let inQuotes = false

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i]
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          current += '"'
          i += 1
        } else {
          inQuotes = false
        }
      } else {
        current += ch
      }
    } else if (ch === '"') {
      inQuotes = true
    } else if (ch === ',') {
      result.push(current)
      current = ''
    } else {
      current += ch
    }
  }
  result.push(current)
  return result
}

async function extractRawRows(
  file: File,
  skiprows: number,
): Promise<{ headers: string[]; rows: Record<string, unknown>[] }> {
  const dotIdx = file.name.lastIndexOf('.')
  const ext = dotIdx >= 0 ? file.name.slice(dotIdx).toLowerCase() : ''

  if (ext === '.csv') {
    const text = (await file.text()).replace(/^\uFEFF/, '')
    const rawLines = text
      .split(/\r?\n/)
      .slice(Math.max(0, skiprows))
      .filter((line) => line.trim().length > 0)

    if (rawLines.length === 0) {
      throw new Error(`El archivo '${file.name}' está vacío y no tiene encabezados.`)
    }

    const headers = parseCsvLine(rawLines[0]).map((h) => cleanString(h).toUpperCase())
    const rows: Record<string, unknown>[] = []

    for (let i = 1; i < rawLines.length; i += 1) {
      const cells = parseCsvLine(rawLines[i])
      const obj: Record<string, unknown> = {}
      headers.forEach((h, idx) => {
        obj[h] = cells[idx] ?? ''
      })
      rows.push(obj)
    }

    return { headers, rows }
  }

  // Excel (.xlsx / .xls) con SheetJS
  const buffer = await file.arrayBuffer()
  const workbook = XLSX.read(buffer, { type: 'array', cellDates: true })
  const firstSheetName = workbook.SheetNames[0]
  if (!firstSheetName) {
    throw new Error(`El archivo '${file.name}' no contiene hojas de cálculo.`)
  }
  const sheet = workbook.Sheets[firstSheetName]
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
    header: 1,
    raw: false,
    defval: '',
  })
  const sliced = matrix
    .slice(Math.max(0, skiprows))
    .filter((row) => Array.isArray(row) && row.some((cell) => cleanString(cell) !== ''))

  if (sliced.length === 0) {
    throw new Error(`El archivo '${file.name}' está vacío y no tiene encabezados.`)
  }

  const headers = (sliced[0] as unknown[]).map((h) => cleanString(h).toUpperCase())
  const rows: Record<string, unknown>[] = []
  for (let i = 1; i < sliced.length; i += 1) {
    const rowArr = sliced[i] as unknown[]
    const obj: Record<string, unknown> = {}
    headers.forEach((h, idx) => {
      obj[h] = rowArr[idx] ?? ''
    })
    rows.push(obj)
  }

  return { headers, rows }
}

function validateHeadersAndRows(
  headers: string[],
  rows: Record<string, unknown>[],
): void {
  if (rows.length === 0) {
    throw new Error('El archivo no contiene registros para procesar.')
  }
  const headerSet = new Set(headers.map((h) => h.trim().toUpperCase()))
  const missing = REQUIRED_COLUMNS.filter((col) => !headerSet.has(col))
  if (missing.length > 0) {
    throw new Error(
      `Faltan columnas obligatorias en el archivo: ${missing.join(', ')}`,
    )
  }
}

function transformRows(
  rows: Record<string, unknown>[],
  ownerId: string,
): { records: NormalizedTransactionRecord[]; duplicadosEliminados: number } {
  const seenIds = new Set<string>()
  const records: NormalizedTransactionRecord[] = []
  let duplicadosEliminados = 0
  const nowIso = new Date().toISOString()

  for (const row of rows) {
    const idTransaccion = cleanString(row.ID_TRANSACCION).slice(0, 64)
    if (!idTransaccion) {
      throw new Error("Se encontraron filas con 'id_transaccion' vacío o nulo.")
    }

    if (seenIds.has(idTransaccion)) {
      duplicadosEliminados += 1
      continue
    }
    seenIds.add(idTransaccion)

    const { iso: fechaEmision, mes } = parseFechaToIso(row.FECHA_EMISION)
    const area = cleanString(row.AREA).slice(0, 100)
    const estado = cleanString(row.ESTADO).slice(0, 50)
    const moneda = cleanString(row.MONEDA).slice(0, 10)

    if (!area || !estado || !moneda) {
      throw new Error(
        `La fila '${idTransaccion}' tiene campos obligatorios vacíos (AREA, ESTADO o MONEDA).`,
      )
    }

    const centroCosto =
      cleanString(row.CENTRO_COSTO).slice(0, 100) || DEFAULT_MISSING_VALUE
    const proveedor =
      cleanString(row.PROVEEDOR).slice(0, 255) || DEFAULT_MISSING_VALUE
    const descripcion = cleanString(row.DESCRIPCION).slice(0, 500)
    const usuarioCrea = cleanString(row.USUARIO_CREA).slice(0, 100)

    const montoNeto = parseNumber2(row.MONTO_NETO, 'monto_neto')
    const igv = parseNumber2(row.IGV, 'igv')
    const montoTotal = parseNumber2(row.MONTO_TOTAL, 'monto_total')

    records.push({
      ownerId,
      id_transaccion: idTransaccion,
      fecha_emision: fechaEmision,
      mes,
      area,
      centro_costo: centroCosto,
      proveedor,
      descripcion,
      estado,
      moneda,
      monto_neto: montoNeto,
      igv,
      monto_total: montoTotal,
      usuario_crea: usuarioCrea,
      updated_at: nowIso,
    })
  }

  return { records, duplicadosEliminados }
}

function makeSafeDocId(ownerId: string, txId: string): string {
  const safeTxId = txId.replace(/[^a-zA-Z0-9_-]/g, '_')
  return `${ownerId}_${safeTxId}`.slice(0, 200)
}

async function logEtlErrorRun(
  ownerId: string,
  runNumber: number,
  fileName: string,
  filasLeidas: number,
  detail: string,
): Promise<void> {
  const runRef = doc(collection(db, 'etl_runs'))
  const batch = writeBatch(db)
  batch.set(runRef, {
    ownerId,
    run_number: runNumber,
    nombre_archivo: fileName.slice(0, 255),
    fecha_ejecucion: new Date().toISOString(),
    filas_leidas: filasLeidas,
    filas_cargadas: 0,
    duplicados_eliminados: 0,
    estado: 'ERROR',
    detalle_error: detail.slice(0, 1000),
  })
  try {
    await batch.commit()
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'etl_runs')
  }
}

export async function processAndUploadFile(
  file: File,
  skiprows: number,
  ownerId: string,
  nextRunNumber: number,
): Promise<UploadResponse> {
  const dotIdx = file.name.lastIndexOf('.')
  const ext = dotIdx >= 0 ? file.name.slice(dotIdx).toLowerCase() : ''

  if (!ext || !SUPPORTED_EXTENSIONS.has(ext)) {
    throw new Error(
      `Extensión de archivo no soportada ('${ext || 'sin extensión'}'). Formatos permitidos: .csv, .xls, .xlsx`,
    )
  }

  let filasLeidas = 0
  let records: NormalizedTransactionRecord[] = []
  let duplicadosEliminados = 0

  try {
    const { headers, rows } = await extractRawRows(file, Math.max(0, Math.floor(skiprows)))
    filasLeidas = rows.length
    validateHeadersAndRows(headers, rows)
    const transformed = transformRows(rows, ownerId)
    records = transformed.records
    duplicadosEliminados = transformed.duplicadosEliminados
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    await logEtlErrorRun(ownerId, nextRunNumber, file.name, filasLeidas, message)
    throw new Error(message)
  }

  const fechaEjecucion = new Date().toISOString()
  const CHUNK_SIZE = 450

  try {
    if (records.length <= CHUNK_SIZE) {
      const batch = writeBatch(db)
      for (const rec of records) {
        const txRef = doc(db, 'transacciones', makeSafeDocId(ownerId, rec.id_transaccion))
        batch.set(txRef, rec)
      }
      const runRef = doc(collection(db, 'etl_runs'))
      batch.set(runRef, {
        ownerId,
        run_number: nextRunNumber,
        nombre_archivo: file.name.slice(0, 255),
        fecha_ejecucion: fechaEjecucion,
        filas_leidas: filasLeidas,
        filas_cargadas: records.length,
        duplicados_eliminados: duplicadosEliminados,
        estado: 'OK',
        detalle_error: '',
      })
      await batch.commit()
    } else {
      for (let i = 0; i < records.length; i += CHUNK_SIZE) {
        const chunk = records.slice(i, i + CHUNK_SIZE)
        const batch = writeBatch(db)
        for (const rec of chunk) {
          const txRef = doc(db, 'transacciones', makeSafeDocId(ownerId, rec.id_transaccion))
          batch.set(txRef, rec)
        }
        if (i + CHUNK_SIZE >= records.length) {
          const runRef = doc(collection(db, 'etl_runs'))
          batch.set(runRef, {
            ownerId,
            run_number: nextRunNumber,
            nombre_archivo: file.name.slice(0, 255),
            fecha_ejecucion: fechaEjecucion,
            filas_leidas: filasLeidas,
            filas_cargadas: records.length,
            duplicados_eliminados: duplicadosEliminados,
            estado: 'OK',
            detalle_error: '',
          })
        }
        await batch.commit()
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'transacciones')
  }

  return {
    run_id: nextRunNumber,
    nombre_archivo: file.name,
    estado: 'OK',
    filas_leidas: filasLeidas,
    filas_cargadas: records.length,
    duplicados_eliminados: duplicadosEliminados,
    fecha_ejecucion: fechaEjecucion,
  }
}

export async function clearUserTransactions(
  ownerId: string,
  txIds: string[],
): Promise<void> {
  if (txIds.length === 0) return
  const CHUNK_SIZE = 450
  try {
    for (let i = 0; i < txIds.length; i += CHUNK_SIZE) {
      const chunk = txIds.slice(i, i + CHUNK_SIZE)
      const batch = writeBatch(db)
      for (const txId of chunk) {
        const txRef = doc(db, 'transacciones', makeSafeDocId(ownerId, txId))
        batch.delete(txRef)
      }
      await batch.commit()
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, 'transacciones')
  }
}

export function computeKpisFromTransactions(
  allTransactions: TransaccionItem[],
  filters: DashboardFilters,
): KpisResponse {
  const areasSet = new Set<string>()
  const estadosSet = new Set<string>()
  const monedasSet = new Set<string>()
  const mesesSet = new Set<string>()

  for (const tx of allTransactions) {
    if (tx.area) areasSet.add(tx.area)
    if (tx.estado) estadosSet.add(tx.estado)
    if (tx.moneda) monedasSet.add(tx.moneda)
    const mes = tx.fecha_emision.slice(0, 7)
    if (mes) mesesSet.add(mes)
  }

  const filtered = allTransactions.filter((tx) => {
    if (filters.area && tx.area !== filters.area) return false
    if (filters.estado && tx.estado !== filters.estado) return false
    if (filters.moneda && tx.moneda !== filters.moneda) return false
    if (filters.mes && tx.fecha_emision.slice(0, 7) !== filters.mes) return false
    return true
  })

  // Totales estrictamente separados por moneda usando centavos enteros
  const currencyMap = new Map<
    string,
    { cantidad: number; netoCents: number; igvCents: number; totalCents: number }
  >()
  const estadoMap = new Map<string, number>()
  const areaMap = new Map<string, { area: string; moneda: string; cantidad: number; totalCents: number }>()
  const monthMap = new Map<string, { mes: string; moneda: string; cantidad: number; totalCents: number }>()

  for (const tx of filtered) {
    const netoCents = Math.round(tx.monto_neto * 100)
    const igvCents = Math.round(tx.igv * 100)
    const totalCents = Math.round(tx.monto_total * 100)

    const cur = currencyMap.get(tx.moneda) ?? {
      cantidad: 0,
      netoCents: 0,
      igvCents: 0,
      totalCents: 0,
    }
    cur.cantidad += 1
    cur.netoCents += netoCents
    cur.igvCents += igvCents
    cur.totalCents += totalCents
    currencyMap.set(tx.moneda, cur)

    estadoMap.set(tx.estado, (estadoMap.get(tx.estado) ?? 0) + 1)

    const areaKey = `${tx.area}||${tx.moneda}`
    const areaCur = areaMap.get(areaKey) ?? {
      area: tx.area,
      moneda: tx.moneda,
      cantidad: 0,
      totalCents: 0,
    }
    areaCur.cantidad += 1
    areaCur.totalCents += totalCents
    areaMap.set(areaKey, areaCur)

    const mes = tx.fecha_emision.slice(0, 7)
    const monthKey = `${mes}||${tx.moneda}`
    const monthCur = monthMap.get(monthKey) ?? {
      mes,
      moneda: tx.moneda,
      cantidad: 0,
      totalCents: 0,
    }
    monthCur.cantidad += 1
    monthCur.totalCents += totalCents
    monthMap.set(monthKey, monthCur)
  }

  const totales_por_moneda: CurrencyTotalItem[] = Array.from(currencyMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([moneda, v]) => ({
      moneda,
      cantidad: v.cantidad,
      monto_neto: v.netoCents / 100,
      igv: v.igvCents / 100,
      monto_total: v.totalCents / 100,
    }))

  const por_estado: EstadoCountItem[] = Array.from(estadoMap.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([estado, cantidad]) => ({ estado, cantidad }))

  const por_area: AreaSummaryItem[] = Array.from(areaMap.values())
    .sort((a, b) => a.area.localeCompare(b.area) || a.moneda.localeCompare(b.moneda))
    .map((v) => ({
      area: v.area,
      moneda: v.moneda,
      cantidad: v.cantidad,
      monto_total: v.totalCents / 100,
    }))

  const por_mes: MonthSummaryItem[] = Array.from(monthMap.values())
    .sort((a, b) => a.mes.localeCompare(b.mes) || a.moneda.localeCompare(b.moneda))
    .map((v) => ({
      mes: v.mes,
      moneda: v.moneda,
      cantidad: v.cantidad,
      monto_total: v.totalCents / 100,
    }))

  return {
    total_transacciones: filtered.length,
    totales_por_moneda,
    por_estado,
    por_area,
    por_mes,
    filtros_disponibles: {
      areas: Array.from(areasSet).sort(),
      estados: Array.from(estadosSet).sort(),
      monedas: Array.from(monedasSet).sort(),
      meses: Array.from(mesesSet).sort(),
    },
  }
}

export function filterAndPaginateTransactions(
  allTransactions: TransaccionItem[],
  filters: DashboardFilters,
  search: string,
  page: number,
  pageSize: number,
): PaginatedTransaccionesResponse {
  const q = search.trim().toLowerCase()

  const filtered = allTransactions
    .filter((tx) => {
      if (filters.area && tx.area !== filters.area) return false
      if (filters.estado && tx.estado !== filters.estado) return false
      if (filters.moneda && tx.moneda !== filters.moneda) return false
      if (filters.mes && tx.fecha_emision.slice(0, 7) !== filters.mes) return false
      if (q) {
        const matchId = tx.id_transaccion.toLowerCase().includes(q)
        const matchProv = tx.proveedor.toLowerCase().includes(q)
        const matchDesc = (tx.descripcion ?? '').toLowerCase().includes(q)
        if (!matchId && !matchProv && !matchDesc) return false
      }
      return true
    })
    .sort(
      (a, b) =>
        b.fecha_emision.localeCompare(a.fecha_emision) ||
        b.id_transaccion.localeCompare(a.id_transaccion),
    )

  const total = filtered.length
  const totalPages = total > 0 ? Math.ceil(total / pageSize) : 0
  const safePage = totalPages > 0 ? Math.min(Math.max(1, page), totalPages) : 1
  const start = (safePage - 1) * pageSize
  const items = filtered.slice(start, start + pageSize)

  return {
    total,
    page: safePage,
    page_size: pageSize,
    total_pages: totalPages,
    items,
  }
}
