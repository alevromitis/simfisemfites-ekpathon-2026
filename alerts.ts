// Delivery for Doko's alerts, built to keep working when the rider loses the connection, for example in the
// metro: the service worker, system notifications, Web Push, the provider clock and the screen wake lock.
// App.tsx decides what to alert. This module only delivers alerts and keeps time.
import { useEffect, useState } from 'react'
import { locale, type Language } from './i18n'

const base = import.meta.env.BASE_URL

export function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return
  const register = () => {
    navigator.serviceWorker.register(`${base}sw.js`).catch(() => {
      // Without a service worker Doko still works online. It just can't open offline or alert in the background.
    })
  }
  if (document.readyState === 'complete') register()
  else window.addEventListener('load', register, { once: true })
}

export function readSaved(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null')
  } catch {
    return null
  }
}

export function writeSaved(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Storage may be full or disabled. Doko works without it, but it can't open offline with saved data.
  }
}

export function clockTime(time: number, seconds = false) {
  return new Date(time).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit', second: seconds ? '2-digit' : undefined })

}

/* ---------- provider clock ----------
   Provider times (event timestamps, valid_until, data_as_of) are epoch milliseconds of the provider's clock.
   The simulator runs faster than real time (SPEED=5 on the demo), so the app measures the rate from the
   health polls. A real provider gives a rate of 1. */
export type ProviderClock = {
  sample(value: number | null | undefined, session?: string | null): void
  /** Estimated provider time now. */
  now(): number
  /** Provider milliseconds per real millisecond. */
  rate(): number
  /** Real (device) time at which the provider clock showed `time`. */
  wallTime(time: number): number
}

/** `saved` is the last live reading from a previous visit, so saved provider times convert while offline. */
export function createProviderClock(saved?: { rate: number; wall: number; clock: number }): ProviderClock {
  const samples: { wall: number; clock: number }[] = []
  let rate = saved && Number.isFinite(saved.rate) && saved.rate > 0 ? saved.rate : 1
  let seeded = false
  let providerSession: string | null | undefined
  if (saved && saved.wall > 0 && saved.clock > 0) {
    samples.push({ wall: saved.wall, clock: saved.clock })
    seeded = true
  }
  const latest = () => samples[samples.length - 1]
  const now = () => {
    const last = latest()
    return last ? last.clock + (Date.now() - last.wall) * rate : Date.now()
  }
  return {
    sample(value, session) {
      if (!value) return
      const wall = Date.now()
      if (seeded) {
        // Live readings replace the saved one: the provider may have restarted since.
        samples.length = 0
        seeded = false
      }
      const last = latest()
      if (last && (session !== providerSession || value < last.clock)) {
        samples.length = 0
        rate = 1
      }
      providerSession = session
      if (latest()?.clock === value) return
      samples.push({ wall, clock: value })
      while (samples.length > 2 && wall - samples[0].wall > 60000) samples.shift()
      const first = samples[0]
      if (wall - first.wall >= 3000) rate = Math.min(100, Math.max(0.05, (value - first.clock) / (wall - first.wall)))
    },
    now,
    rate: () => rate,
    wallTime: time => Date.now() - (now() - time) / rate,
  }
}

/* ---------- system notifications ---------- */
export type NotificationState = NotificationPermission | 'unsupported'

export function notificationState(): NotificationState {
  return 'Notification' in window ? Notification.permission : 'unsupported'
}

export async function requestNotifications(): Promise<NotificationState> {
  if (!('Notification' in window)) return 'unsupported'
  try {
    return await Notification.requestPermission()
  } catch {
    return Notification.permission
  }
}

/** iPhone and iPad allow notifications only for web apps opened from the Home Screen. */
export function needsHomeScreen() {
  const apple = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  return apple && !(navigator as Navigator & { standalone?: boolean }).standalone
    && !matchMedia('(display-mode: standalone)').matches
}

async function registration() {
  if (!('serviceWorker' in navigator)) return undefined
  try {
    return await navigator.serviceWorker.getRegistration()
  } catch {
    return undefined
  }
}

export type SystemAlert = { tag: string; vibrate?: number[]; warn?: boolean; lang?: string; body?: string }

// TypeScript's DOM types leave out options that Chromium and Firefox support.
type FullNotificationOptions = NotificationOptions & { vibrate?: number[]; renotify?: boolean; timestamp?: number }

/** Shows an alert as a system notification. Works offline: nothing leaves the device. */
export async function showSystemNotification(title: string, alert: SystemAlert) {
  if (notificationState() !== 'granted') return false
  const options: FullNotificationOptions = {
    body: alert.body,
    tag: alert.tag,
    lang: alert.lang ?? 'en',
    icon: `${base}icons/icon-192.png`,
    badge: `${base}icons/badge-96.png`,
    requireInteraction: alert.warn === true,
    renotify: false,
    timestamp: Date.now(),
    ...(alert.vibrate?.length ? { vibrate: alert.vibrate } : {}),
  }
  try {
    const worker = await registration()
    if (worker) await worker.showNotification(title, options)
    else new Notification(title, options)
    return true
  } catch {
    return false
  }
}

/* ---------- Web Push ----------
   With push on, the Doko server sends watched alerts through the browser's push service, so they arrive
   while Doko is closed. The push service also holds alerts while the phone is offline and delivers them
   when it reconnects. */
export type PushWatch = { station: string; vehicle?: string; types: string[] }
export type PushState = 'off' | 'on' | 'setup' | 'unsupported' | 'unavailable' | 'error'

function keyBytes(key: string) {
  const text = atob(key.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(key.length / 4) * 4, '='))
  const bytes = new Uint8Array(new ArrayBuffer(text.length))
  for (let index = 0; index < text.length; index++) bytes[index] = text.charCodeAt(index)
  return bytes
}

function sameKey(current: ArrayBuffer | null, key: string) {
  if (!current) return false
  const a = new Uint8Array(current)
  const b = keyBytes(key)
  return a.length === b.length && a.every((value, index) => value === b[index])
}

export type PushSetup = { worker: ServiceWorkerRegistration; key: string }

/** Load everything needed for subscribe() before the rider taps the notification control. */
export async function preparePush(api: string, signal: AbortSignal): Promise<PushSetup | PushState> {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return 'unsupported'
  try {
    const response = await fetch(api + '/push', { signal, cache: 'no-store' })
    if (response.status === 404) return 'unavailable'
    if (!response.ok) return 'error'
    const { enabled, public_key: key } = await response.json()
    if (enabled === false || typeof key !== 'string') return 'unavailable'
    const worker = await Promise.race([
      navigator.serviceWorker.ready,
      new Promise<undefined>(resolve => setTimeout(resolve, 8000, undefined)),
    ])
    if (!worker?.pushManager || signal.aborted) return 'error'
    const existing = await worker.pushManager.getSubscription()
    if (existing && !sameKey(existing.options.applicationServerKey, key)) await existing.unsubscribe()
    return { worker, key }
  } catch {
    return 'error'
  }
}

/** Call directly from a rider gesture. Safari requires this even when permission was already granted. */
export function subscribeToPush({ worker, key }: PushSetup) {
  return worker.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) })
}

/** Update the server only after the browser has granted a push subscription. */
export async function syncPush(api: string, setup: PushSetup, watches: PushWatch[], vibrate: boolean, language: Language, signal: AbortSignal): Promise<PushState> {
  if (notificationState() !== 'granted') return 'off'
  try {
    const subscription = await setup.worker.pushManager.getSubscription()
    if (!subscription || !sameKey(subscription.options.applicationServerKey, setup.key)) return 'setup'
    const response = await fetch(api + '/push/subscribe', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ subscription, watches, vibrate, language }),
      signal,
    })
    return response.ok ? 'on' : 'error'
  } catch {
    return 'error'
  }
}

/** Stops background alerts on the server and in the browser. */
export async function disablePush(api: string) {
  try {
    const worker = await registration()
    const subscription = await worker?.pushManager?.getSubscription()
    if (!subscription) return
    await subscription.unsubscribe()
    await fetch(api + '/push/unsubscribe', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ endpoint: subscription.endpoint }),
      signal: AbortSignal.timeout(5000),
    }).catch(() => undefined)
  } catch {
    // Nothing else to do: the server drops subscriptions the browser no longer accepts.
  }
}

/* ---------- screen wake lock ----------
   Keeps the screen on while the rider watches a vehicle or station, so the page stays awake and on-device
   estimates fire on time even without a connection. */
export function useWakeLock(active: boolean) {
  const supported = 'wakeLock' in navigator
  const [locked, setLocked] = useState(false)

  useEffect(() => {
    if (!supported || !active) return
    let sentinel: WakeLockSentinel | null = null
    let stopped = false

    async function lock() {
      if (stopped || document.visibilityState !== 'visible' || (sentinel && !sentinel.released)) return
      try {
        sentinel = await navigator.wakeLock.request('screen')
        if (stopped) {
          await sentinel.release()
          return
        }
        setLocked(true)
        sentinel.addEventListener('release', () => setLocked(false))
      } catch {
        setLocked(false)
      }
    }

    void lock()
    document.addEventListener('visibilitychange', lock)
    return () => {
      stopped = true
      document.removeEventListener('visibilitychange', lock)
      void sentinel?.release().catch(() => undefined)
      setLocked(false)
    }
  }, [supported, active])

  return { supported, locked }
}
