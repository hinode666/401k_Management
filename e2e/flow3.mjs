// PWA の確認：本番ビルド（vite preview）で、オフライン起動・オフラインでの記録・新バージョンの案内を通す。
// 使い方: npm run build してから  vite preview --port 4173  を起動し、  node e2e/flow3.mjs [ベースURL]
// ※ 新バージョンの確認のため、dist/sw.js の末尾にコメントを足す（次の build で元に戻る）。
import { appendFileSync, mkdirSync } from 'node:fs'
import { chromium, devices } from '@playwright/test'

const origin = process.argv[2] ?? 'http://localhost:4173'
const BASE = '/401k_Management/'
const out = 'test-results/flow3'
mkdirSync(out, { recursive: true })

const results = []
async function step(name, fn) {
  try {
    await fn()
    results.push({ name, ok: true })
    console.log(`OK   ${name}`)
  } catch (e) {
    results.push({ name, ok: false })
    console.log(`NG   ${name}\n     ${String(e.message).split('\n')[0]}`)
  }
}
const eq = (a, b, what) => {
  if (a !== b) throw new Error(`${what}: 期待 ${JSON.stringify(b)} / 実際 ${JSON.stringify(a)}`)
}

const browser = await chromium.launch()
const ctx = await browser.newContext({ ...devices['iPhone 15'], locale: 'ja-JP', acceptDownloads: true })
const page = await ctx.newPage()
const errors = []
const requestedHosts = new Set()
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && errors.push(m.text()))
ctx.on('request', (r) => {
  try {
    const u = new URL(r.url())
    if (u.protocol.startsWith('http')) requestedHosts.add(u.host)
  } catch {
    /* data: など */
  }
})

await page.goto(`${origin}${BASE}`)
await page.waitForSelector('h1')

await step('マニフェストが base（サブパス）で正しく、アイコンがすべて取得できる', async () => {
  const m = await page.evaluate(async (b) => {
    const link = document.querySelector('link[rel="manifest"]')
    const res = await fetch(link.href)
    const json = await res.json()
    const icons = await Promise.all(json.icons.map(async (i) => (await fetch(new URL(i.src, link.href))).status))
    const touch = document.querySelector('link[rel="apple-touch-icon"]')
    return { json, icons, touch: (await fetch(touch.href)).status, touchHref: touch.getAttribute('href'), b }
  }, BASE)
  eq(m.json.display, 'standalone', 'display')
  eq(m.json.start_url, BASE, 'start_url')
  eq(m.json.scope, BASE, 'scope')
  eq(m.json.id, BASE, 'id')
  eq(m.json.name, '確定拠出年金管理', 'name')
  eq(m.json.icons.some((i) => i.sizes === '192x192'), true, '192')
  eq(m.json.icons.some((i) => i.sizes === '512x512' && i.purpose === 'maskable'), true, '512 maskable')
  eq(m.icons.every((s) => s === 200), true, `アイコンの取得: ${m.icons}`)
  eq(m.touch, 200, 'apple-touch-icon')
  eq(m.touchHref, `${BASE}apple-touch-icon.png`, 'apple-touch-icon の href')
})

await step('Service Worker が登録・有効化され、アプリ一式がプリキャッシュされる', async () => {
  await page.evaluate(() => navigator.serviceWorker.ready)
  const info = await page.waitForFunction(async () => {
    const names = await caches.keys()
    const pre = names.find((n) => n.includes('precache'))
    if (!pre) return false
    const keys = await (await caches.open(pre)).keys()
    return keys.length >= 10 ? { count: keys.length, urls: keys.map((k) => new URL(k.url).pathname) } : false
  }, null, { timeout: 15000 })
  const v = await info.jsonValue()
  for (const must of [`${BASE}index.html`, `${BASE}manifest.webmanifest`, `${BASE}pwa-192.png`]) {
    if (!v.urls.some((u) => u === must || u.startsWith(must))) throw new Error(`プリキャッシュにない: ${must}`)
  }
  if (!v.urls.some((u) => /\/assets\/index-.*\.js$/.test(u))) throw new Error('JS がプリキャッシュにない')
  if (!v.urls.some((u) => /\/assets\/index-.*\.css$/.test(u))) throw new Error('CSS がプリキャッシュにない')
})

await step('オンラインで初回設定を済ませる（記録 1 件）', async () => {
  // 一度リロードして、Service Worker の管理下で開く
  await page.reload()
  await page.waitForSelector('h1')
  await page.getByRole('button', { name: 'このまま始める' }).click()
  await page.getByLabel('投資額（累計）').pressSequentially('900000')
  await page.getByLabel('運用額（評価額）').pressSequentially('1000000')
  await page.getByRole('button', { name: '次へ' }).click()
  await page.getByLabel('目標額').pressSequentially('2000000')
  await page.getByRole('button', { name: '次へ' }).click()
  await page.getByRole('button', { name: 'はじめる' }).click()
  await page.getByText('来月から線になります').waitFor()
})

await step('機内モード（オフライン）でリロードしても起動し、データが残っている', async () => {
  await ctx.setOffline(true)
  await page.reload()
  await page.getByRole('heading', { name: '年金', level: 1 }).waitFor()
  await page.getByText('来月から線になります').waitFor()
  await page.screenshot({ path: `${out}/01-offline-main.png` })
})

await step('オフラインで、記録の追加・設定画面・バックアップの書き出しができる', async () => {
  await page.getByRole('button', { name: /記録を追加|今月の記録を入力/ }).click()
  const sheet = page.getByRole('dialog')
  await sheet.waitFor()
  // 今月が記録済みなので値が入っている。運用額を直して保存（上書き確認あり）
  const val = page.getByLabel('運用額（評価額）')
  await val.fill('')
  await val.pressSequentially('1100000')
  await page.getByRole('button', { name: '保存', exact: true }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: '上書きする' }).click()
  await page.getByRole('status').filter({ hasText: '記録しました' }).waitFor()
  await page.getByRole('button', { name: '設定' }).click()
  await page.getByRole('region', { name: '設定' }).waitFor()
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByText('バックアップを書き出す', { exact: true }).click(),
  ])
  if (!/^dc-backup-\d{4}-\d{2}-\d{2}\.json$/.test(download.suggestedFilename())) throw new Error(download.suggestedFilename())
  await page.goBack()
  await page.getByRole('region', { name: '設定' }).waitFor({ state: 'detached' })
})

await step('オフラインで、アプリ内の別の URL で開いても index.html にフォールバックして起動する', async () => {
  const p2 = await ctx.newPage()
  await p2.goto(`${origin}${BASE}index.html`)
  await p2.getByRole('heading', { name: '年金', level: 1 }).waitFor()
  await p2.close()
})

await ctx.setOffline(false)

await step('新しいバージョンが見つかると、トーストで知らせる。勝手には再読み込みしない', async () => {
  await page.reload()
  await page.waitForSelector('h1')
  await page.evaluate(() => (window.__marker = 'before-update'))
  // dist/sw.js を書き換えて「新しい版」を作る（ブラウザはバイト列の違いで更新を検知する）
  appendFileSync('dist/sw.js', `\n// e2e update ${Date.now()}\n`)
  await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.getRegistration()
    await reg.update()
  })
  const toast = page.getByRole('status').filter({ hasText: '新しいバージョンがあります' })
  await toast.waitFor({ timeout: 15000 })
  await toast.getByRole('button', { name: '更新' }).waitFor()
  await page.screenshot({ path: `${out}/02-update-toast.png` })
  // 3 秒たっても消えず（persistent）、再読み込みもされない
  await page.waitForTimeout(3500)
  await toast.waitFor()
  eq(await page.evaluate(() => window.__marker), 'before-update', '勝手に再読み込みされていない')
})

await step('「更新」を押すと、新しい版に切り替わって再読み込みされる', async () => {
  await page
    .getByRole('status')
    .filter({ hasText: '新しいバージョンがあります' })
    .getByRole('button', { name: '更新' })
    .click()
  await page.waitForFunction(() => window.__marker === undefined, null, { timeout: 15000 })
  await page.getByRole('heading', { name: '年金', level: 1 }).waitFor()
  await page.getByRole('status').filter({ hasText: '新しいバージョンがあります' }).waitFor({ state: 'detached', timeout: 5000 })
})

await step('実行時の通信先は、この（localhost の）サーバーだけ', async () => {
  const hosts = [...requestedHosts]
  const external = hosts.filter((h) => !/^localhost(:\d+)?$/.test(h))
  if (external.length) throw new Error(`外部への通信: ${external.join(', ')}`)
})

await step('コンソールエラーがない', async () => {
  const real = errors.filter((e) => !/favicon/.test(e))
  if (real.length) throw new Error(real[0])
})

await browser.close()
const failed = results.filter((r) => !r.ok).length
console.log(`\n${results.length - failed}/${results.length} 件成功`)
process.exit(failed ? 1 : 0)
