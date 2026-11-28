/// <reference types="vitest/config" />
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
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
    plugins: [react(), tailwindcss()],
    test: {
      environment: 'node',
      include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
    },
  }
})
