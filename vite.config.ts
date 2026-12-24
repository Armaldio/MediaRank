import { fileURLToPath, URL } from 'node:url'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// GitHub Pages serves the app from a sub-path (`/MediaRank/`).
const base = process.env.BASE_PATH ?? '/'

export default defineConfig({
  base,
  plugins: [
    vue(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'MovieRank',
        short_name: 'MovieRank',
        description: 'Rank your Floppy films through duels',
        id: base,
        start_url: base,
        scope: base,
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#121212',
        theme_color: '#121212',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/image\.tmdb\.org\//,
            handler: 'CacheFirst',
            options: {
              cacheName: 'posters',
              // Posters are loaded without CORS (TMDB does not always send the header),
              // so responses are opaque. Those weigh heavily on the quota: keep few.
              cacheableResponse: { statuses: [0, 200] },
              expiration: {
                maxEntries: 60,
                maxAgeSeconds: 30 * 24 * 3600,
                purgeOnQuotaError: true,
              },
            },
          },
        ],
      },
    }),
  ],
  // Lets `vite preview` be reached through `tailscale serve`.
  preview: {
    allowedHosts: ['.ts.net'],
    // Optional: serve Supabase from the app's own origin, so that a local stack
    // can stay bound to localhost.
    proxy: process.env.SUPABASE_PROXY
      ? Object.fromEntries(
          ['/auth/v1', '/rest/v1', '/functions/v1'].map((path) => [
            path,
            process.env.SUPABASE_PROXY!,
          ]),
        )
      : undefined,
  },
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
})
