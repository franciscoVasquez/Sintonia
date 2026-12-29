// Avisos push: suscripción de este dispositivo y programación del aviso de cada tarjeta del mazo.
// El aviso solo dice «Tienes una sorpresa de <nombre>»: el texto de la tarjeta nunca sale en la
// pantalla de bloqueo.
import { apiEnabled, apiFetch, isCoupled } from '../store/store'
import { base64UrlToBytes, isIos, pushState, wantsSchedule, type PushState } from './pushState'

const hasPush = () => typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

const standalone = () =>
  matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true

/** El service worker solo se registra en producción (ver index.html). */
async function registration(): Promise<ServiceWorkerRegistration | undefined> {
  if (!hasPush()) return undefined
  return (await navigator.serviceWorker.getRegistration()) ?? undefined
}

export async function currentPushState(): Promise<PushState> {
  const reg = await registration().catch(() => undefined)
  const sub = await reg?.pushManager.getSubscription().catch(() => null)
  return pushState({
    apiEnabled,
    coupled: isCoupled(),
    hasPush: hasPush() && !!reg,
    ios: isIos(navigator.userAgent, navigator.maxTouchPoints),
    standalone: standalone(),
    permission: 'Notification' in window ? Notification.permission : 'unsupported',
    subscribed: !!sub,
  })
}

/** Debe llamarse desde un toque del usuario: el navegador solo pide permiso así. */
export async function enablePush(): Promise<PushState> {
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') return currentPushState()
  const reg = (await registration()) ?? (await navigator.serviceWorker.ready)
  const { publicKey } = (await apiFetch<{ publicKey: string }>('/push/key'))!
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64UrlToBytes(publicKey) }))
  await apiFetch('/me/push', 'PUT', sub.toJSON())
  return currentPushState()
}

export async function disablePush(): Promise<PushState> {
  const sub = await (await registration())?.pushManager.getSubscription()
  if (sub) {
    await apiFetch('/me/push', 'DELETE', { endpoint: sub.endpoint }).catch(() => {})
    await sub.unsubscribe()
  }
  return currentPushState()
}

/** Programa el aviso para la pareja. Sin backend o sin pareja no hace nada. */
export async function scheduleCardPush(card: { id: string; releaseAt: string }): Promise<void> {
  if (!apiEnabled || !isCoupled() || !wantsSchedule(card.releaseAt, new Date())) return
  await apiFetch(`/couple/cards/${encodeURIComponent(card.id)}/schedule`, 'POST', { releaseAt: card.releaseAt })
}

export async function unscheduleCardPush(id: string): Promise<void> {
  if (!apiEnabled || !isCoupled()) return
  await apiFetch(`/couple/cards/${encodeURIComponent(id)}/schedule`, 'DELETE')
}
