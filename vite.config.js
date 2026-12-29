import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.js',
      includeAssets: ['favicon.ico', 'favicon.png', 'favicon-32x32.png', 'favicon-16x16.png', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-192.png', 'icon-maskable-512.png', 'robots.txt', 'sitemap.xml'],
      injectManifest: {
        globPatterns: ['**/*.{js,css,html}'],
      },
      devOptions: {
        enabled: true,
        type: 'module',
      },
      manifest: {
        name: 'أنا مؤمن - تطبيق القرآن الكريم',
        short_name: 'أنا مؤمن',
        description: 'أنا مؤمن: تطبيق متكامل للقرآن الكريم قراءة واستماع مع التفسير الميسّر، إذاعة القاهرة ومكة، مواقيت الصلاة، الأذان، بوصلة القبلة، والأربعون النووية.',
        theme_color: '#0d4f38',
        background_color: '#000000',
        display: 'standalone',
        orientation: 'portrait',
        scope: '/al-thikr/',
        start_url: '/al-thikr/',
        dir: 'rtl',
        lang: 'ar',
        categories: ['books', 'lifestyle', 'education'],
        icons: [
          {
            src: 'icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: 'icon-maskable-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'maskable'
          },
          {
            src: 'icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any'
          },
          {
            src: 'icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable'
          },
          {
            src: 'custom-icon.jpg',
            sizes: '512x512',
            type: 'image/jpeg',
            purpose: 'any'
          }
        ]
      }
    })
  ],
  base: '/al-thikr/',
})
