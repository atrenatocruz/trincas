import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

const BASE = process.env.GITHUB_PAGES ? '/trincas/' : '/'

// https://vite.dev/config/
export default defineConfig({
  base: BASE,
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false, // registado em src/main.jsx
      includeAssets: ['favicon.svg', 'icons/apple-touch-icon.png'],
      manifest: {
        id: BASE,
        lang: 'pt-PT',
        name: 'Trincas',
        short_name: 'Trincas',
        description: 'Marca os pontos do jogo à mesa ou joga online com os amigos.',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#2F4A3C',
        theme_color: '#2F4A3C',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,webp,woff,woff2}'],
        // A política de privacidade é uma página à parte (não a app).
        navigateFallbackDenylist: [/privacy\.html$/],
      },
    }),
  ],
  test: {
    environment: 'node',
  },
  // Links temporários (Cloudflare Tunnel) para testar com amigos a partir deste PC.
  preview: { allowedHosts: ['.trycloudflare.com'] },
})
