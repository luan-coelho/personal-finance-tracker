'use client'

import { useMutation } from '@tanstack/react-query'
import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'

import { requestJson } from '@/hooks/use-cycle'

import { routes } from '@/lib/routes'

/**
 * Estado do lembrete neste aparelho:
 * - `unsupported`: o navegador não tem Web Push;
 * - `install`: iPhone/iPad fora do app instalado (o push só funciona na Tela de Início, iOS 16.4+);
 * - `no-worker`: sem service worker (ex.: `pnpm dev`, onde o Serwist fica desligado);
 * - `denied`: a permissão de notificações foi negada nos ajustes do aparelho.
 */
export type PushStatus = 'loading' | 'unsupported' | 'install' | 'no-worker' | 'denied' | 'off' | 'on'

const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY

function urlBase64ToUint8Array(base64: string) {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4)
  const raw = atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(raw, char => char.charCodeAt(0))
}

function isIos() {
  return (
    /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  )
}

function isStandalone() {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  )
}

async function getRegistration() {
  if (!('serviceWorker' in navigator)) return undefined
  return navigator.serviceWorker.getRegistration()
}

async function readStatus(): Promise<{ status: PushStatus; subscription: PushSubscription | null }> {
  const hasPush = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
  if (!hasPush) {
    return { status: isIos() && !isStandalone() ? 'install' : 'unsupported', subscription: null }
  }
  if (!VAPID_PUBLIC_KEY) return { status: 'unsupported', subscription: null }

  const registration = await getRegistration()
  if (!registration) return { status: 'no-worker', subscription: null }
  if (Notification.permission === 'denied') return { status: 'denied', subscription: null }

  const subscription = await registration.pushManager.getSubscription()
  return { status: subscription ? 'on' : 'off', subscription }
}

/** Lembrete diário à noite neste aparelho: ativar, desativar e testar. */
export function usePushSubscription() {
  const [status, setStatus] = useState<PushStatus>('loading')
  const [subscription, setSubscription] = useState<PushSubscription | null>(null)

  const refresh = useCallback(async () => {
    const next = await readStatus()
    setStatus(next.status)
    setSubscription(next.subscription)
  }, [])

  useEffect(() => {
    refresh().catch(() => setStatus('unsupported'))
  }, [refresh])

  const enable = useMutation({
    mutationFn: async () => {
      // A permissão só é pedida aqui, depois do toque no botão.
      const permission = await Notification.requestPermission()
      if (permission !== 'granted') {
        throw new Error('Sem permissão para notificações. Ative nos ajustes do aparelho.')
      }
      const registration = await getRegistration()
      if (!registration || !VAPID_PUBLIC_KEY) throw new Error('Este aparelho não está pronto para notificações')

      const created = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY),
      })
      try {
        await requestJson(routes.api.pushSubscriptions.base, { method: 'POST', body: JSON.stringify(created.toJSON()) })
      } catch (error) {
        await created.unsubscribe()
        throw error
      }
    },
    onSuccess: () => toast.success('Lembrete ativado neste aparelho'),
    onError: (error: Error) => toast.error(error.message),
    onSettled: refresh,
  })

  const disable = useMutation({
    mutationFn: async () => {
      if (!subscription) return
      const { endpoint } = subscription
      await subscription.unsubscribe()
      await requestJson(routes.api.pushSubscriptions.base, { method: 'DELETE', body: JSON.stringify({ endpoint }) })
    },
    onSuccess: () => toast.success('Lembrete desativado neste aparelho'),
    onError: (error: Error) => toast.error(error.message),
    onSettled: refresh,
  })

  const test = useMutation({
    mutationFn: async () => {
      if (!subscription) throw new Error('Ative o lembrete primeiro')
      await requestJson(routes.api.pushSubscriptions.test, {
        method: 'POST',
        body: JSON.stringify({ endpoint: subscription.endpoint }),
      })
    },
    onSuccess: () => toast.success('Notificação enviada. Deve chegar em instantes.'),
    onError: (error: Error) => toast.error(error.message),
  })

  return { status, endpoint: subscription?.endpoint ?? null, enable, disable, test }
}
