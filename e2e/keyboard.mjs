// キーボード表示時の入力シートの確認。Chromium にはソフトウェアキーボードがないので、
// visualViewport の高さを小さくして「下から 420px が隠れている」状態を作る（実機の代わりではない）。
// 使い方: 開発サーバーを起動してから  node e2e/keyboard.mjs [ベースURL]
import { mkdirSync } from 'node:fs'
import { chromium, devices } from '@playwright/test'

const base = process.argv[2] ?? 'http://localhost:5199'
const out = 'test-results/keyboard'
mkdirSync(out, { recursive: true })
const KEYBOARD = 420

const browser = await chromium.launch()
const ctx = await browser.newContext({ ...devices['iPhone 15'], colorScheme: 'dark', locale: 'ja-JP' })
const page = await ctx.newPage()
await page.setViewportSize({ width: 393, height: 852 })
await page.goto(`${base}/?demo=missing&standalone=1`)
await page.getByRole('button', { name: '今月の記録を入力' }).click()
await page.getByRole('dialog').waitFor()
await page.waitForTimeout(700)

await page.evaluate((kb) => {
  const vv = window.visualViewport
  Object.defineProperty(vv, 'height', { configurable: true, get: () => window.innerHeight - kb })
  vv.dispatchEvent(new Event('resize'))
}, KEYBOARD)

let failed = 0
const check = (ok, name) => {
  console.log(`${ok ? 'OK  ' : 'NG  '} ${name}`)
  if (!ok) failed++
}
const visibleBottom = 852 - KEYBOARD

for (const label of ['投資額（累計）', '運用額（評価額）']) {
  const field = page.getByLabel(label)
  await field.focus()
  await page.waitForTimeout(900)
  const box = await field.boundingBox()
  check(box.y >= 0 && box.y + box.height <= visibleBottom, `${label}がキーボードの上に見える（下端 ${Math.round(box.y + box.height)} ≤ ${visibleBottom}）`)
  // 入力欄の中央に、ほかの要素が重なっていない
  const onTop = await field.evaluate((el) => {
    const r = el.getBoundingClientRect()
    return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === el
  })
  check(onTop, `${label}に、ほかの要素が重なっていない`)
  await field.pressSequentially('1500000')
}

const save = page.getByRole('button', { name: '保存', exact: true })
const s = await save.boundingBox()
check(s.y >= 0 && s.y + s.height <= visibleBottom, '「保存」がキーボードの上に見える')
await page.screenshot({ path: `${out}/sheet-keyboard.png`, clip: { x: 0, y: 0, width: 393, height: visibleBottom } })
await save.click()
await page.getByRole('status').filter({ hasText: '記録しました' }).waitFor()
check(true, 'キーボード表示中に保存できる')

await browser.close()
console.log(failed ? `\n${failed} 件失敗` : '\nすべて成功')
process.exit(failed ? 1 : 0)
