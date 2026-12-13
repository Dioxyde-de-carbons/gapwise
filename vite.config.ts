import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: './',
  plugins: [
    preact(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'script-defer',
      manifest: {
        name: 'Gapwise: tolerance stack-ups',
        short_name: 'Gapwise',
        description: 'Free, open-source tolerance stack-up analysis: worst case, RSS and Monte Carlo.',
        theme_color: '#f3efe4',
        background_color: '#f3efe4',
        display: 'standalone',
        start_url: './',
        icons: [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any maskable' }],
      },
      workbox: { globPatterns: ['**/*.{js,css,html,svg,webmanifest}'] },
    }),
  ],
  build: { target: 'es2022', sourcemap: true },
  worker: { format: 'es' },
});
