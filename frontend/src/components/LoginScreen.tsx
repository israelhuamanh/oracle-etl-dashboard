import {
  AlertTriangle,
  Database,
  ExternalLink,
  FileSpreadsheet,
  Loader2,
  Lock,
  ShieldCheck,
} from 'lucide-react'

interface LoginScreenProps {
  isSigningIn: boolean
  error: {
    message: string
    standaloneUrl?: string
  } | null
  onSignIn: () => void
}

export function LoginScreen({
  isSigningIn,
  error,
  onSignIn,
}: LoginScreenProps) {
  return (
    <div className="flex min-h-screen flex-col justify-center bg-slate-50 px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto w-full max-w-md">
        {/* Identidad */}
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-900 text-white shadow-sm">
            <Database className="h-7 w-7" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Oracle Cloud ETL
          </h1>
          <p className="mt-1.5 text-sm text-slate-500">
            Automatización de Reportes Financieros
          </p>
        </div>

        {/* Tarjeta de acceso */}
        <main className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="mb-6">
            <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700">
              <Lock className="h-3.5 w-3.5 text-slate-600" />
              Acceso restringido
            </div>
            <h2 className="text-lg font-semibold text-slate-900">
              Inicia sesión para continuar
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Usa tu cuenta de Google para acceder al panel financiero, importar
              exportaciones y consultar tu historial de cargas.
            </p>
          </div>

          {error && (
            <div
              id="login-error-alert"
              role="alert"
              className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <div className="space-y-2">
                  <p className="text-xs font-medium leading-relaxed text-amber-900">
                    {error.message}
                  </p>
                  {error.standaloneUrl && (
                    <a
                      href={error.standaloneUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800"
                    >
                      Open in Browser to Sign In
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
              </div>
            </div>
          )}

          <button
            id="btn-login-google"
            type="button"
            onClick={onSignIn}
            disabled={isSigningIn}
            className="flex w-full items-center justify-center gap-3 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-800 shadow-2xs transition hover:border-slate-400 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSigningIn ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin text-slate-600" />
                Abriendo ventana de Google...
              </>
            ) : (
              <>
                <svg
                  className="h-5 w-5"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path
                    fill="#4285F4"
                    d="M23.49 12.27c0-.79-.07-1.55-.2-2.27H12v4.3h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.45 1.14-4.06 1.14-3.12 0-5.77-2.11-6.71-4.95H1.29v3.1A12 12 0 0 0 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.29 14.28A7.2 7.2 0 0 1 4.91 12c0-.79.14-1.56.38-2.28v-3.1H1.29A12 12 0 0 0 0 12c0 1.94.46 3.77 1.29 5.38l4-3.1Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.77c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.62l4 3.1c.94-2.84 3.59-4.95 6.71-4.95Z"
                  />
                </svg>
                Continuar con Google
              </>
            )}
          </button>

          {/* Garantías de privacidad */}
          <div className="mt-6 space-y-2.5 border-t border-slate-100 pt-5 text-xs text-slate-500">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>Tus transacciones e historial son privados por cuenta.</span>
            </div>
            <div className="flex items-center gap-2">
              <FileSpreadsheet className="h-4 w-4 shrink-0 text-blue-600" />
              <span>
                Validación automática, deduplicación y métricas PEN / USD separadas.
              </span>
            </div>
          </div>
        </main>
      </div>
    </div>
  )
}
