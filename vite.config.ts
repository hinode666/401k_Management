/// <reference types="vitest/config" />
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'
import { readFileSync } from 'node:fs'

const pkg = JSON.parse(readFileSync('./package.json', 'utf8')) as { version: string }

// base は環境変数 VITE_BASE で切り替える。既定はリポジトリ名 401k_Management。
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const raw = env.VITE_BASE ?? process.env.VITE_BASE ?? '/401k_Management/'
  // 先頭と末尾のスラッシュを必ず 1 つにそろえる（"./" のような相対指定はそのまま）
  const base = raw.startsWith('.') ? raw : `/${raw.replace(/^\/+|\/+$/g, '')}/`.replace(/^\/\/$/, '/')
  return {
    base,
    define: { __APP_VERSION__: JSON.stringify(pkg.version) },
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        // 新しい版は自動では反映しない。トーストで知らせ、ユーザーが「更新」を押したときだけ切り替える
        registerType: 'prompt',
        includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
        manifest: {
          // id・start_url・scope は base から作る（GitHub Pages のサブパスでも壊れない）
          id: base,
          start_url: base,
          scope: base,
          name: '確定拠出年金管理',
          short_name: '確定拠出年金',
          description: '確定拠出年金の投資額・運用額・目標を毎月記録して、目標カーブより上か下かを確認します。',
          lang: 'ja',
          display: 'standalone',
          orientation: 'portrait',
          background_color: '#F5F5F7',
          theme_color: '#F5F5F7',
          icons: [
            { src: 'pwa-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
            { src: 'pwa-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
            { src: 'pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: {
          // アプリ一式（JS・CSS・HTML・アイコン・マニフェスト）をすべてプリキャッシュする。
          // Web フォントは使わない（システムフォントのみ）ので、フォントのファイルはない
          globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest,woff2}'],
          // どの URL で開かれても、オフラインで index.html を返す
          navigateFallback: `${base}index.html`,
          cleanupOutdatedCaches: true,
          // prompt 方式：新しい Service Worker は、ユーザーが「更新」するまで待機する
          skipWaiting: false,
          clientsClaim: false,
        },
      }),
    ],
    test: {
      environment: 'node',
      include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
    },
  }
})
