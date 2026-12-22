import { initializeApp } from 'firebase/app'
import {
  GoogleAuthProvider,
  getAuth,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth'
import { getFirestore } from 'firebase/firestore'

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || '',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '',
}

const firestoreDatabaseId =
  import.meta.env.VITE_FIREBASE_DATABASE_ID || 'oracle-etl-db'

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId,
)

const app = initializeApp(
  isFirebaseConfigured
    ? firebaseConfig
    : {
        apiKey: 'demo-placeholder-key',
        authDomain: 'demo.firebaseapp.com',
        projectId: 'demo-project',
        appId: '1:000000000000:web:0000000000000000000000',
      },
)

export const db = getFirestore(app, firestoreDatabaseId)
export const auth = getAuth(app)

export const OperationType = {
  CREATE: 'create',
  UPDATE: 'update',
  DELETE: 'delete',
  LIST: 'list',
  GET: 'get',
  WRITE: 'write',
} as const

export type OperationType = (typeof OperationType)[keyof typeof OperationType]

export interface FirestoreErrorInfo {
  error: string
  operationType: OperationType
  path: string | null
  authInfo: {
    userId?: string | null
    email?: string | null
    emailVerified?: boolean | null
    isAnonymous?: boolean | null
    tenantId?: string | null
    providerInfo?: { providerId?: string | null; email?: string | null }[]
  }
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const u = auth.currentUser
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: u?.uid,
      email: u?.email,
      emailVerified: u?.emailVerified,
      isAnonymous: u?.isAnonymous,
      tenantId: u?.tenantId,
      providerInfo:
        u?.providerData?.map((p) => ({
          providerId: p.providerId,
          email: p.email,
        })) || [],
    },
  }
  console.error('Firestore Error: ', JSON.stringify(errInfo))
  throw new Error(JSON.stringify(errInfo))
}

const POPUP_FALLBACK_CODES = new Set([
  'auth/popup-blocked',
  'auth/popup-closed-by-user',
  'auth/cancelled-popup-request',
  'auth/unauthorized-domain',
])

export class AuthPopupFallbackError extends Error {
  code: string
  standaloneUrl: string

  constructor(code: string, message: string, standaloneUrl: string) {
    super(message)
    this.name = 'AuthPopupFallbackError'
    this.code = code
    this.standaloneUrl = standaloneUrl
  }
}

export function getStandaloneUrl(): string {
  const url = new URL(window.location.href)
  if (url.hostname === '127.0.0.1') {
    url.hostname = 'localhost'
  }
  return url.toString()
}

export function isEmbeddedWebview(): boolean {
  try {
    return window.self !== window.top
  } catch {
    return true
  }
}

export async function signInWithGoogle(): Promise<User> {
  if (!isFirebaseConfigured) {
    throw new Error(
      'Falta configurar las variables VITE_FIREBASE_* en frontend/.env (consulta frontend/.env.example).',
    )
  }

  const standaloneUrl = new URL(window.location.href)
  if (standaloneUrl.hostname === '127.0.0.1') {
    standaloneUrl.hostname = 'localhost'
    window.location.replace(standaloneUrl.toString())
    throw new AuthPopupFallbackError(
      'auth/redirecting-localhost',
      'Redirigiendo a localhost para iniciar sesión...',
      standaloneUrl.toString(),
    )
  }

  try {
    const provider = new GoogleAuthProvider()
    const result = await signInWithPopup(auth, provider)
    return result.user
  } catch (err: unknown) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code: unknown }).code)
        : 'auth/unknown'
    if (POPUP_FALLBACK_CODES.has(code) || isEmbeddedWebview()) {
      throw new AuthPopupFallbackError(
        code,
        'No se pudo completar el inicio de sesión en esta ventana emergente. Ábrelo en una pestaña del navegador para continuar.',
        standaloneUrl.toString(),
      )
    }
    throw err
  }
}

export async function signOutUser(): Promise<void> {
  await signOut(auth)
}
