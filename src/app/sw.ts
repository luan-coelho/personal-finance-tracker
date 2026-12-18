import {
  CacheFirst,
  ExpirationPlugin,
  NetworkFirst,
  NetworkOnly,
  type PrecacheEntry,
  Serwist,
  type SerwistGlobalConfig,
  StaleWhileRevalidate,
} from 'serwist'

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined
  }
}

declare const self: ServiceWorkerGlobalScope

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  disableDevLogs: true,
  fallbacks: {
    entries: [
      {
        url: '/~offline',
        matcher: ({ request }) => request.destination === 'document',
      },
    ],
  },
  runtimeCaching: [
    // 1) NextAuth — NEVER cache (auth state must be fresh; cached redirects break OAuth).
    {
      matcher: ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith('/api/auth'),
      handler: new NetworkOnly(),
    },
    // 2) Other same-origin API routes (GET) — network-first with short cache fallback.
    {
      matcher: ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith('/api/'),
      method: 'GET',
      handler: new NetworkFirst({
        cacheName: 'api-cache',
        networkTimeoutSeconds: 5,
        plugins: [
          new ExpirationPlugin({
            maxEntries: 64,
            maxAgeSeconds: 60 * 5,
          }),
        ],
      }),
    },
    // 3) Next.js optimized images — stale-while-revalidate.
    {
      matcher: ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith('/_next/image'),
      handler: new StaleWhileRevalidate({
        cacheName: 'next-image',
        plugins: [
          new ExpirationPlugin({
            maxEntries: 128,
            maxAgeSeconds: 60 * 60 * 24 * 30,
          }),
        ],
      }),
    },
    // 4) Next.js build assets — cache-first (hashed, immutable).
    {
      matcher: ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith('/_next/static'),
      handler: new CacheFirst({
        cacheName: 'next-static',
        plugins: [
          new ExpirationPlugin({
            maxEntries: 256,
            maxAgeSeconds: 60 * 60 * 24 * 365,
          }),
        ],
      }),
    },
    // 5) Google Fonts stylesheets.
    {
      matcher: ({ url }) => url.origin === 'https://fonts.googleapis.com',
      handler: new StaleWhileRevalidate({
        cacheName: 'google-fonts-stylesheets',
      }),
    },
    // 6) Google Fonts files.
    {
      matcher: ({ url }) => url.origin === 'https://fonts.gstatic.com',
      handler: new CacheFirst({
        cacheName: 'google-fonts-webfonts',
        plugins: [
          new ExpirationPlugin({
            maxEntries: 16,
            maxAgeSeconds: 60 * 60 * 24 * 365,
          }),
        ],
      }),
    },
    // 7) Same-origin images — cache-first.
    {
      matcher: ({ request, sameOrigin }) => sameOrigin && request.destination === 'image',
      handler: new CacheFirst({
        cacheName: 'static-image-assets',
        plugins: [
          new ExpirationPlugin({
            maxEntries: 64,
            maxAgeSeconds: 60 * 60 * 24 * 30,
          }),
        ],
      }),
    },
    // 8) HTML navigations — network-first with offline fallback.
    {
      matcher: ({ request }) => request.mode === 'navigate',
      handler: new NetworkFirst({
        cacheName: 'pages',
        networkTimeoutSeconds: 3,
        plugins: [
          new ExpirationPlugin({
            maxEntries: 32,
            maxAgeSeconds: 60 * 60 * 24,
          }),
        ],
      }),
    },
  ],
})

serwist.addEventListeners()

// Web Push (lembrete do módulo Ciclo). O payload vem de `src/lib/push/web-push-server.ts`.
self.addEventListener('push', event => {
  let payload: { title?: string; body?: string; url?: string; tag?: string } = {}
  try {
    payload = event.data?.json() ?? {}
  } catch {
    payload = { body: event.data?.text() }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title || 'Finanças Pessoais', {
      body: payload.body,
      tag: payload.tag,
      icon: '/icon-192x192.png',
      badge: '/icon-192x192.png',
      data: { url: payload.url || '/admin/home' },
    }),
  )
})

self.addEventListener('notificationclick', event => {
  event.notification.close()

  const targetUrl = new URL(event.notification.data?.url || '/admin/home', self.location.origin)

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(clientList => {
      const targetClient = clientList.find(client => {
        const clientUrl = new URL(client.url)
        return clientUrl.origin === targetUrl.origin && clientUrl.pathname === targetUrl.pathname
      })

      if (targetClient && 'focus' in targetClient) {
        return targetClient.focus()
      }

      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl.href)
      }
    }),
  )
})
