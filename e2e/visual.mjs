// 見た目の確認（指示書 第15章 9）。iPhone サイズで、ライト/ダーク × 文字サイズ（標準・大・最大）の
// 全画面のスクリーンショットを撮り、崩れを自動で検査する。
//   - 横スクロール・画面外へのはみ出し
//   - 文字の切れ（省略表示・はみ出し）
//   - タップ領域が 44×44px 未満の操作部品
// 使い方: 開発サーバーを起動してから  node e2e/visual.mjs [ベースURL] [出力フォルダ]
//   環境変数 SIZES=17,23,53 / SCHEMES=light,dark で絞り込める。問題があれば終了コード 1。
import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium, devices } from '@playwright/test'

const base = process.argv[2] ?? 'http://localhost:5199'
const out = process.argv[3] ?? 'test-results/visual'
const SIZES = (process.env.SIZES ?? '17,23,53').split(',').map(Number)
const SCHEMES = (process.env.SCHEMES ?? 'light,dark').split(',')
// iOS の「文字サイズ」：標準＝17px（Body）、大＝xxxLarge 23px、最大＝アクセシビリティ最大（AX5）53px
const SIZE_NAME = { 17: '標準', 23: '大', 53: '最大' }

/** ページ内で崩れを調べる。返り値は問題の一覧。 */
async function audit(page) {
  return page.evaluate(() => {
    const issues = []
    const vw = window.innerWidth
    const describe = (el) => {
      const text = (el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 24)
      return `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}「${text}」`
    }
    const visible = (el) => {
      const r = el.getBoundingClientRect()
      if (r.width === 0 || r.height === 0) return false
      const cs = getComputedStyle(el)
      if (cs.visibility === 'hidden' || cs.display === 'none' || Number(cs.opacity) === 0) return false
      if (el.closest('[aria-hidden="true"], [inert], .sr-only')) return false
      return true
    }

    // 1) 横スクロール
    const over = document.documentElement.scrollWidth - vw
    if (over > 1) issues.push(`横スクロールが発生（はみ出し ${over}px）`)

    // 2) 画面の左右にはみ出している要素
    for (const el of document.querySelectorAll('body *')) {
      if (!visible(el)) continue
      if (el.closest('svg') && el.tagName.toLowerCase() !== 'svg') continue
      const r = el.getBoundingClientRect()
      if (r.right > vw + 1.5 || r.left < -1.5) {
        // スクロール領域・固定レイヤー（スライド中など）の内側は除く
        issues.push(`画面外にはみ出し: ${describe(el)}（left ${Math.round(r.left)} / right ${Math.round(r.right)}）`)
      }
    }

    // 3) 文字の切れ（省略表示・overflow hidden で隠れている）
    for (const el of document.querySelectorAll('body *')) {
      if (!visible(el)) continue
      const cs = getComputedStyle(el)
      if (el.scrollWidth > el.clientWidth + 1 && (cs.overflowX === 'hidden' || cs.textOverflow === 'ellipsis') && el.clientWidth > 0) {
        if (el.matches('li, ul, section') && cs.textOverflow !== 'ellipsis') continue // 角丸の切り抜き用
        issues.push(`文字が切れている: ${describe(el)}（${el.scrollWidth}px > ${el.clientWidth}px）`)
      }
    }

    // 4) タップ領域（44×44px 以上）
    const targets = document.querySelectorAll('button, a[href], input:not([type=hidden]):not([type=file]), select, textarea, [role=button], [role=radio]')
    for (const el of targets) {
      if (!visible(el)) continue
      const r = el.getBoundingClientRect()
      if (r.width < 43.5 || r.height < 43.5) issues.push(`タップ領域が小さい: ${describe(el)}（${Math.round(r.width)}×${Math.round(r.height)}px）`)
    }
    // 5) ヘッダー内の部品同士の重なり（戻る／キャンセルとタイトルなど）
    for (const header of document.querySelectorAll('header')) {
      if (!visible(header)) continue
      const kids = [...header.children].filter(visible)
      for (let i = 0; i < kids.length; i++) {
        for (let j = i + 1; j < kids.length; j++) {
          const a = kids[i].getBoundingClientRect()
          const b = kids[j].getBoundingClientRect()
          const w = Math.min(a.right, b.right) - Math.max(a.left, b.left)
          const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
          if (w > 2 && h > 2) issues.push(`ヘッダー内が重なっている: ${describe(kids[i])} と ${describe(kids[j])}`)
        }
      }
    }
    return [...new Set(issues)]
  })
}

const report = []
let problems = 0

for (const scheme of SCHEMES) {
  for (const size of SIZES) {
    const dir = `${out}/${scheme}-${SIZE_NAME[size] ?? size}`
    mkdirSync(dir, { recursive: true })
    const browser = await chromium.launch()
    const ctx = await browser.newContext({ ...devices['iPhone 15'], colorScheme: scheme, locale: 'ja-JP' })
    // iOS の文字サイズ設定を再現：html の基準サイズを変える（アプリは rem で組んでいる）
    await ctx.addInitScript((px) => {
      const apply = () => {
        const s = document.createElement('style')
        s.textContent = `html{font-size:${px}px !important}`
        document.head.appendChild(s)
      }
      if (document.head) apply()
      else document.addEventListener('DOMContentLoaded', apply)
    }, size)
    const page = await ctx.newPage()
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))

    // layer を指定すると、重なっている画面（固定レイヤー）をその高さで撮る。
    // （フルページ撮影は固定レイヤーの外側までメイン画面が写り込んでしまうため）
    const check = async (name, { full = true, layer = null } = {}) => {
      await page.waitForTimeout(450)
      if (layer) {
        const h = await page.evaluate(
          (n) => document.querySelector(`[role="region"][aria-label="${n}"]`)?.scrollHeight ?? 852,
          layer,
        )
        await page.setViewportSize({ width: 393, height: Math.min(Math.max(h, 852), 4000) })
        await page.waitForTimeout(250)
        await page.screenshot({ path: `${dir}/${name}.png`, fullPage: false })
        await page.setViewportSize({ width: 393, height: 852 })
        await page.waitForTimeout(150)
      } else {
        await page.screenshot({ path: `${dir}/${name}.png`, fullPage: full })
      }
      const issues = await audit(page)
      const label = `${scheme}/${SIZE_NAME[size]}/${name}`
      report.push({ label, issues })
      problems += issues.length
      console.log(`${issues.length === 0 ? 'OK  ' : 'NG  '} ${label}${issues.length ? `\n      - ${issues.join('\n      - ')}` : ''}`)
    }
    const go = async (q) => {
      await page.goto(`${base}/${q}`)
      await page.waitForSelector('h1')
      await page.waitForTimeout(700)
    }

    // 初回起動（データなしの状態で先に撮る）
    await go('?standalone=0')
    await check('onboarding-0-guide')
    await page.getByRole('button', { name: 'このまま始める' }).click()
    await page.getByLabel('投資額（累計）').pressSequentially('900000')
    await page.getByLabel('運用額（評価額）').pressSequentially('1000000')
    await check('onboarding-1-record')
    await page.getByRole('button', { name: '次へ' }).click()
    await page.getByLabel('目標額').pressSequentially('5000000')
    await check('onboarding-2-goal')
    await page.getByRole('button', { name: '次へ' }).click()
    await check('onboarding-3-done')

    // メイン画面の各状態
    for (const [name, q] of [
      ['main-ahead', '?demo=1&standalone=1'],
      ['main-missing', '?demo=missing&standalone=1'],
      ['main-behind', '?demo=behind&standalone=1'],
      ['main-mixed', '?demo=mixed&standalone=1'],
      ['main-past', '?demo=past&standalone=1'],
      ['main-one', '?demo=one&standalone=1'],
    ]) {
      await go(q)
      await check(name)
    }

    // シート・ダイアログ・各画面（データありの状態から）
    await go('?demo=1&standalone=1')
    await page.getByRole('button', { name: /記録を追加|今月の記録を入力/ }).click()
    await page.getByRole('dialog').waitFor()
    await check('sheet-new', { full: false })
    await page.getByLabel('運用額（評価額）').fill('')
    await page.getByLabel('運用額（評価額）').pressSequentially('900000')
    await page.getByRole('button', { name: '保存', exact: true }).click()
    await page.getByRole('alertdialog').waitFor()
    await check('dialog-overwrite', { full: false })
    await page.getByRole('alertdialog').getByRole('button', { name: 'キャンセル' }).click()
    await page.getByRole('button', { name: 'キャンセル' }).first().click()
    await page.getByRole('dialog').waitFor({ state: 'detached' })

    await go('?demo=1&standalone=1')
    await page.locator('section[aria-label="履歴"] li button').nth(1).click()
    await page.getByRole('dialog').waitFor()
    await check('sheet-edit', { full: false })
    await page.getByRole('button', { name: 'この記録を削除' }).click()
    await page.getByRole('alertdialog').waitFor()
    await check('dialog-delete', { full: false })

    await go('?demo=1&standalone=1')
    await page.getByRole('button', { name: '設定' }).click()
    await page.getByRole('region', { name: '設定' }).waitFor()
    await page.waitForTimeout(500)
    await check('settings', { layer: '設定' })
    await page.getByText('目標額・目標時期', { exact: true }).click()
    await page.getByRole('region', { name: '目標額・目標時期' }).waitFor()
    await check('goal-edit', { layer: '目標額・目標時期' })
    await page.goBack()
    await page.getByText('目標を見直す', { exact: true }).click()
    await page.getByRole('region', { name: '目標を見直す' }).waitFor()
    await check('goal-review', { layer: '目標を見直す' })
    await page.goBack()
    await page.getByText('見直しの履歴', { exact: true }).click()
    await page.getByRole('region', { name: '見直しの履歴' }).waitFor()
    await check('review-history', { layer: '見直しの履歴' })

    if (errors.length) {
      problems += errors.length
      console.log(`NG  ${scheme}/${SIZE_NAME[size]} コンソールエラー: ${errors[0]}`)
    }
    await browser.close()
  }
}

writeFileSync(`${out}/report.json`, JSON.stringify(report, null, 2))
const ng = report.filter((r) => r.issues.length > 0)
console.log(`\n${report.length - ng.length}/${report.length} 画面で問題なし（問題 ${problems} 件）。スクリーンショット: ${out}/`)
process.exit(problems ? 1 : 0)
