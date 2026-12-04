// キーボード表示時の入力シートの確認。Chromium にはソフトウェアキーボードがないので、
// visualViewport の高さと位置を差し替えて状況を作る（実機の代わりではない）。
//   height … キーボードを除いた、見えている高さ
//   offsetTop … iPhone が入力欄を見せようとして、見えている範囲を下へずらした量
// 使い方: 開発サーバーを起動してから  node e2e/keyboard.mjs [ベースURL]
import { mkdirSync } from 'node:fs'
import { chromium, devices } from '@playwright/test'

const base = process.argv[2] ?? 'http://localhost:5199'
const out = 'test-results/keyboard'
mkdirSync(out, { recursive: true })
const KEYBOARD = 420

let failed = 0
const check = (ok, name) => {
  console.log(`${ok ? 'OK  ' : 'NG  '} ${name}`)
  if (!ok) failed++
}

const browser = await chromium.launch()
for (const offsetTop of [0, 180]) {
  console.log(`\n── 見えている範囲のずれ ${offsetTop}px ──`)
  const ctx = await browser.newContext({ ...devices['iPhone 15'], colorScheme: 'dark', locale: 'ja-JP' })
  const page = await ctx.newPage()
  await page.setViewportSize({ width: 393, height: 852 })
  await page.goto(`${base}/?demo=missing&standalone=1`)
  await page.getByRole('button', { name: '今月の記録を入力' }).click()
  await page.getByRole('dialog').waitFor()
  await page.waitForTimeout(700)

  await page.evaluate(
    ([kb, top]) => {
      const vv = window.visualViewport
      Object.defineProperty(vv, 'height', { configurable: true, get: () => window.innerHeight - kb })
      Object.defineProperty(vv, 'offsetTop', { configurable: true, get: () => top })
      vv.dispatchEvent(new Event('resize'))
    },
    [KEYBOARD, offsetTop],
  )
  const top = offsetTop
  const bottom = offsetTop + 852 - KEYBOARD
  const visible = async (locator) => {
    const b = await locator.boundingBox()
    return b.y >= top - 1 && b.y + b.height <= bottom + 1
  }
  const save = page.getByRole('button', { name: '保存', exact: true })
  const cancel = page.getByRole('button', { name: 'キャンセル' })

  for (const label of ['投資額（累計）', '運用額（評価額）']) {
    const field = page.getByLabel(label)
    await field.focus()
    await page.waitForTimeout(800)
    check(await visible(field), `${label}が見える`)
    check(
      await field.evaluate((el) => {
        const r = el.getBoundingClientRect()
        return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === el
      }),
      `${label}に、ほかの要素が重なっていない`,
    )
    await field.pressSequentially('1500000')
    check((await visible(save)) && (await visible(cancel)), `${label}の入力中も「キャンセル」「保存」が見える`)
    check(await visible(page.getByLabel('年月')), `${label}の入力中も、年月がはみ出さない`)
  }

  await page.screenshot({
    path: `${out}/sheet-keyboard-${offsetTop}.png`,
    clip: { x: 0, y: top, width: 393, height: bottom - top },
  })
  await save.click()
  await page.getByRole('status').filter({ hasText: '記録しました' }).waitFor()
  check(true, 'キーボード表示中に保存できる')
  await ctx.close()
}

await browser.close()
console.log(failed ? `\n${failed} 件失敗` : '\nすべて成功')
process.exit(failed ? 1 : 0)
