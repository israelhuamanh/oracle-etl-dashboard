import { useRef, useState } from 'react'
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Loader2,
  ShieldCheck,
  Sparkles,
  Trash2,
  UploadCloud,
  X,
} from 'lucide-react'
import { formatDateTime } from '../services/apiClient'
import { buildSampleCsvFile, downloadSampleCsvFile } from '../services/demoData'
import { processAndUploadFile } from '../services/etlService'
import {
  auth,
  AuthPopupFallbackError,
  signInWithGoogle,
} from '../services/firebase'
import type { UploadResponse } from '../types/api'

interface UploadPanelProps {
  nextRunNumber: number
  hasExistingData: boolean
  onClearData: () => Promise<void>
  onNavigateDashboard: () => void
}

export function UploadPanel({
  nextRunNumber,
  hasExistingData,
  onClearData,
  onNavigateDashboard,
}: UploadPanelProps) {
  const inputRef = useRef<HTMLInputElement | null>(null)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [skiprows, setSkiprows] = useState<number>(0)
  const [isDragging, setIsDragging] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const [isClearing, setIsClearing] = useState(false)
  const [uploadResult, setUploadResult] = useState<UploadResponse | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [popupFallbackUrl, setPopupFallbackUrl] = useState<string | null>(null)

  const handleFileSelection = (file: File | null) => {
    setSelectedFile(file)
    setUploadResult(null)
    setErrorMessage(null)
    setPopupFallbackUrl(null)
  }

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setIsDragging(false)
    const droppedFile = event.dataTransfer.files?.[0] ?? null
    if (droppedFile) {
      handleFileSelection(droppedFile)
    }
  }

  const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    if (!isDragging) setIsDragging(true)
  }

  const handleDragLeave = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setIsDragging(false)
  }

  const executeFileUpload = async (fileToProcess: File, rowsToSkip: number) => {
    setIsUploading(true)
    setUploadResult(null)
    setErrorMessage(null)
    setPopupFallbackUrl(null)

    try {
      let currentUser = auth.currentUser
      if (!currentUser) {
        currentUser = await signInWithGoogle()
      }

      const result = await processAndUploadFile(
        fileToProcess,
        rowsToSkip,
        currentUser.uid,
        nextRunNumber,
      )
      setUploadResult(result)
    } catch (err) {
      if (err instanceof AuthPopupFallbackError) {
        setErrorMessage(err.message)
        setPopupFallbackUrl(err.standaloneUrl)
      } else if (err instanceof Error) {
        setErrorMessage(err.message)
      } else {
        setErrorMessage('Error inesperado al procesar el archivo.')
      }
    } finally {
      setIsUploading(false)
    }
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!selectedFile || isUploading) return
    await executeFileUpload(selectedFile, skiprows)
  }

  const handleQuickDemoLoad = async () => {
    if (isUploading) return
    const sampleFile = buildSampleCsvFile()
    setSelectedFile(sampleFile)
    await executeFileUpload(sampleFile, 0)
  }

  const handleClearAll = async () => {
    if (isClearing || isUploading) return
    setIsClearing(true)
    setUploadResult(null)
    setErrorMessage(null)
    try {
      await onClearData()
    } finally {
      setIsClearing(false)
    }
  }

  const clearSelection = () => {
    setSelectedFile(null)
    setUploadResult(null)
    setErrorMessage(null)
    setPopupFallbackUrl(null)
    if (inputRef.current) {
      inputRef.current.value = ''
    }
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            Importar Exportación de Oracle Cloud
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Arrastra un archivo <span className="font-mono text-slate-700">.csv</span>,{' '}
            <span className="font-mono text-slate-700">.xlsx</span> o{' '}
            <span className="font-mono text-slate-700">.xls</span>. El sistema valida
            las 12 columnas obligatorias, normaliza nulos y evita duplicados de forma
            idempotente.
          </p>
        </div>
        <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-600">
          <ShieldCheck className="h-4 w-4 text-emerald-600" />
          Carga segura con validación previa
        </div>
      </div>

      {/* Barra rápida de demostración */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-100 bg-blue-50/50 px-4 py-3">
        <p className="text-xs text-slate-700">
          <span className="font-semibold text-slate-900">Modo demostración:</span>{' '}
          prueba la carga automatizada en 1 clic o descarga la plantilla CSV con las 12
          columnas de Oracle Cloud.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <button
            id="btn-upload-quick-demo"
            type="button"
            disabled={isUploading}
            onClick={() => {
              void handleQuickDemoLoad()
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white shadow-2xs transition hover:bg-blue-700 disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Probar con datos de ejemplo (1 clic)
          </button>
          <button
            id="btn-download-sample-csv"
            type="button"
            onClick={downloadSampleCsvFile}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            Descargar CSV de muestra
          </button>
          {hasExistingData && (
            <button
              id="btn-clear-user-data"
              type="button"
              disabled={isClearing || isUploading}
              onClick={() => {
                void handleClearAll()
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-medium text-rose-700 transition hover:bg-rose-50 disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              {isClearing ? 'Vaciando...' : 'Vaciar transacciones'}
            </button>
          )}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Zona Drag & Drop */}
        <div
          id="upload-dropzone"
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onClick={() => inputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              inputRef.current?.click()
            }
          }}
          className={`group flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-10 text-center transition-all ${
            isDragging
              ? 'border-blue-500 bg-blue-50/70'
              : selectedFile
                ? 'border-slate-300 bg-slate-50/70 hover:border-blue-400'
                : 'border-slate-300 bg-slate-50/40 hover:border-blue-400 hover:bg-blue-50/30'
          }`}
        >
          <input
            id="file-upload-input"
            ref={inputRef}
            type="file"
            accept=".csv,.xlsx,.xls"
            className="hidden"
            onChange={(e) => handleFileSelection(e.target.files?.[0] ?? null)}
          />

          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-white text-blue-600 shadow-xs ring-1 ring-slate-200 transition-transform group-hover:scale-105">
            {selectedFile ? (
              <FileSpreadsheet className="h-6 w-6 text-emerald-600" />
            ) : (
              <UploadCloud className="h-6 w-6" />
            )}
          </div>

          {selectedFile ? (
            <div className="space-y-1">
              <p className="text-sm font-semibold text-slate-900">
                {selectedFile.name}
              </p>
              <p className="text-xs text-slate-500">
                {(selectedFile.size / 1024).toFixed(2)} KB — Haz clic para cambiar el
                archivo
              </p>
            </div>
          ) : (
            <div className="space-y-1">
              <p className="text-sm font-medium text-slate-800">
                Arrastra y suelta tu archivo aquí, o{' '}
                <span className="font-semibold text-blue-600 underline decoration-blue-300 underline-offset-2">
                  examina tu equipo
                </span>
              </p>
              <p className="text-xs text-slate-500">
                Soporta CSV (UTF-8 con BOM) y Excel (.xlsx, .xls)
              </p>
            </div>
          )}
        </div>

        {/* Parámetro opcional skiprows y acciones */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="w-full sm:max-w-xs">
            <label
              htmlFor="skiprows-input"
              className="block text-xs font-medium text-slate-700"
            >
              Filas a omitir (skiprows) — opcional
            </label>
            <input
              id="skiprows-input"
              type="number"
              min={0}
              step={1}
              value={skiprows}
              onChange={(e) => {
                const parsed = Number.parseInt(e.target.value, 10)
                setSkiprows(Number.isNaN(parsed) || parsed < 0 ? 0 : parsed)
              }}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-2xs transition focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
            <p className="mt-1 text-[11px] text-slate-500">
              Útil cuando el reporte Excel incluye filas de encabezado previas.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {selectedFile && !isUploading && (
              <button
                id="btn-clear-file"
                type="button"
                onClick={clearSelection}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
              >
                <X className="h-4 w-4" />
                Quitar
              </button>
            )}

            <button
              id="btn-upload-submit"
              type="submit"
              disabled={!selectedFile || isUploading}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500"
            >
              {isUploading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Procesando ETL...
                </>
              ) : (
                <>
                  <UploadCloud className="h-4 w-4" />
                  Procesar y Cargar Datos
                </>
              )}
            </button>
          </div>
        </div>
      </form>

      {/* Tarjeta de éxito */}
      {uploadResult && (
        <div
          id="upload-success-card"
          role="status"
          className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50/80 p-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
              <div>
                <h3 className="text-sm font-semibold text-emerald-900">
                  Carga ETL completada con éxito (Run #{uploadResult.run_id})
                </h3>
                <p className="mt-0.5 text-xs text-emerald-700">
                  Archivo procesado:{' '}
                  <span className="font-mono font-medium">
                    {uploadResult.nombre_archivo}
                  </span>{' '}
                  · {formatDateTime(uploadResult.fecha_ejecucion)}
                </p>
              </div>
            </div>

            <button
              id="btn-go-dashboard"
              type="button"
              onClick={onNavigateDashboard}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-800"
            >
              Ver Dashboard actualizado
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-lg border border-emerald-200/80 bg-white px-4 py-3">
              <p className="text-xs font-medium text-slate-500">Filas leídas</p>
              <p className="mt-1 text-xl font-bold text-slate-900 tabular-nums">
                {uploadResult.filas_leidas}
              </p>
            </div>
            <div className="rounded-lg border border-emerald-200/80 bg-white px-4 py-3">
              <p className="text-xs font-medium text-slate-500">
                Duplicados eliminados
              </p>
              <p className="mt-1 text-xl font-bold text-amber-600 tabular-nums">
                {uploadResult.duplicados_eliminados}
              </p>
            </div>
            <div className="rounded-lg border border-emerald-200/80 bg-white px-4 py-3">
              <p className="text-xs font-medium text-slate-500">Filas cargadas</p>
              <p className="mt-1 text-xl font-bold text-emerald-700 tabular-nums">
                {uploadResult.filas_cargadas}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Alerta de error */}
      {errorMessage && (
        <div
          id="upload-error-alert"
          role="alert"
          className="mt-6 rounded-xl border border-rose-200 bg-rose-50 p-4"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
            <div className="space-y-1.5">
              <h3 className="text-sm font-semibold text-rose-900">
                Error al validar o procesar el archivo
              </h3>
              <p className="text-sm text-rose-800">{errorMessage}</p>
              {popupFallbackUrl ? (
                <a
                  href={popupFallbackUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
                >
                  Open in Browser to Sign In
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              ) : (
                <p className="text-xs text-rose-700/90">
                  La operación fue revertida de forma segura: los datos previos en el
                  dashboard permanecen intactos.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
