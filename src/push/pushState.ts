// Partes puras de los avisos push del frontend (testeadas).

export type PushState =
  | 'unavailable' // sin backend o sin pareja
  | 'unsupported' // el navegador no tiene Web Push
  | 'needs-install' // iPhone/iPad: solo con la app añadida a la pantalla de inicio
  | 'denied' // el usuario bloqueó las notificaciones
  | 'off'
  | 'on'

export interface Env {
  apiEnabled: boolean
  coupled: boolean
  hasPush: boolean
  ios: boolean
  standalone: boolean
  permission: NotificationPermission | 'unsupported'
  subscribed: boolean
}

export function pushState(e: Env): PushState {
  if (!e.apiEnabled || !e.coupled) return 'unavailable'
  // En iOS el PushManager solo existe dentro de la PWA instalada.
  if (e.ios && !e.standalone) return 'needs-install'
  if (!e.hasPush || e.permission === 'unsupported') return 'unsupported'
  if (e.permission === 'denied') return 'denied'
  return e.permission === 'granted' && e.subscribed ? 'on' : 'off'
}

export function isIos(userAgent: string, maxTouchPoints: number): boolean {
  // iPadOS se presenta como Mac: se distingue por la pantalla táctil.
  return /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1)
}

/** Clave VAPID (base64url) → bytes para `applicationServerKey`. */
export function base64UrlToBytes(b64url: string): Uint8Array<ArrayBuffer> {
  const b64 = b64url.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (b64url.length % 4)) % 4)
  const bin = atob(b64)
  const out = new Uint8Array(new ArrayBuffer(bin.length))
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

/** ¿Hay que programar aviso para esta tarjeta? Las vencidas hace rato ya están en «Hoy». */
export function wantsSchedule(releaseAt: string, now: Date): boolean {
  const t = Date.parse(releaseAt)
  return !Number.isNaN(t) && t > now.getTime() - 5 * 60_000
}
