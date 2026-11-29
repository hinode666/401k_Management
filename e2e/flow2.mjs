// 初回起動・設定・目標の変更と見直し・バックアップ・全データ削除の操作を、実際のブラウザで通して確認する。
// 使い方: 開発サーバーを起動してから  node e2e/flow2.mjs [ベースURL]
import { mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium, devices } from '@playwright/test'

const base = process.argv[2] ?? 'http://localhost:5199'
const out = 'test-results/flow2'
mkdirSync(out, { recursive: true })
const scheme = process.env.SCHEME ?? 'light'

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
let prevYm = '' // 初回起動で選んだ記録の年月（先月）

const browser = await chromium.launch()
const ctx = await browser.newContext({ ...devices['iPhone 15'], colorScheme: scheme, locale: 'ja-JP', acceptDownloads: true })
const page = await ctx.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
const shot = (name) => page.screenshot({ path: `${out}/${name}-${scheme}.png` })
const dlg = () => page.getByRole('alertdialog')
const layer = (name) => page.getByRole('region', { name })

// ───── 初回起動 ─────
await page.goto(`${base}/?standalone=0`)
await page.waitForSelector('h1')

await step('Safari のタブ（standalone でない）では、まずホーム画面への追加を図で案内する', async () => {
  await page.getByRole('heading', { name: 'ホーム画面に追加しましょう' }).waitFor()
  await page.getByRole('img', { name: /共有ボタン/ }).waitFor()
  await page.getByText('ホーム画面のアプリには引き継がれません').waitFor()
  await page.waitForTimeout(300)
  await shot('01-guide')
})

await step('「このまま始める」で 1 ステップ目へ。運用額 0 円は次へ進めない', async () => {
  await page.getByRole('button', { name: 'このまま始める' }).click()
  await page.getByRole('heading', { name: '今の記録を入れましょう' }).waitFor()
  await page.getByRole('img', { name: '3つのうち1つ目' }).waitFor()
  const next = page.getByRole('button', { name: '次へ' })
  eq(await next.isDisabled(), true, '空のとき次へが無効')
  // 年月は選べる（初期値は今月。今月より後は選べない）。先月を選んで進める
  const now = new Date()
  const thisYm = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
  const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1)
  prevYm = `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, '0')}`
  const ymField = page.getByLabel('年月')
  eq(await ymField.getAttribute('type'), 'month', '年月は選択式')
  eq(await ymField.inputValue(), thisYm, '初期値は今月')
  eq(await ymField.getAttribute('max'), thisYm, '今月より後は選べない')
  await ymField.fill(prevYm)
  eq(await ymField.inputValue(), prevYm, '先月を選べた')
  await page.getByLabel('投資額（累計）').pressSequentially('900000')
  await page.getByLabel('運用額（評価額）').pressSequentially('0')
  await page.getByText('運用額は0円より大きい値を入力してください').waitFor()
  eq(await next.isDisabled(), true, '運用額0円で次へが無効')
  await shot('02-step1-error')
  const val = page.getByLabel('運用額（評価額）')
  await val.fill('')
  await val.pressSequentially('1000000')
  eq(await next.isDisabled(), false, '入力後は有効')
  await shot('03-step1')
})

await step('2 ステップ目：目標額と時期で、必要成長率とプレビューが即座に更新される', async () => {
  await page.getByRole('button', { name: '次へ' }).click()
  await page.getByRole('heading', { name: '目標を決めましょう' }).waitFor()
  eq(await page.getByRole('button', { name: '次へ' }).isDisabled(), true, '目標額が空なら次へが無効')
  await page.getByLabel('目標額').pressSequentially('2000000')
  await page.getByText(/^年 \d+\.\d%$/).first().waitFor()
  const r1 = await page.getByText(/^年 \d+\.\d%$/).first().innerText()
  await page.getByLabel('目標額').fill('')
  await page.getByLabel('目標額').pressSequentially('5000000')
  await page.waitForTimeout(200)
  const r2 = await page.getByText(/^年 \d+\.\d%$/).first().innerText()
  if (r1 === r2) throw new Error(`目標額を変えても成長率が変わらない: ${r1}`)
  await page.getByText('かなり高い目標です').waitFor() // 100万→500万を10年は 17% 超
  await page.waitForTimeout(300)
  await shot('04-step2')
  await page.getByLabel('目標額').fill('')
  await page.getByLabel('目標額').pressSequentially('2000000')
})

await step('3 ステップ目（完了）→「はじめる」でメイン画面。記録1件の表示', async () => {
  await page.getByRole('button', { name: '次へ' }).click()
  await page.getByRole('heading', { name: '準備ができました' }).waitFor()
  const [py, pm] = prevYm.split('-').map(Number)
  await page.getByText(`${py}年${pm}月`, { exact: true }).waitFor() // 完了画面に、選んだ年月が出る
  await shot('05-step3')
  await page.getByRole('button', { name: 'はじめる' }).click()
  await page.getByRole('heading', { name: '年金', level: 1 }).waitFor()
  await page.getByText('来月から線になります').waitFor()
  // 選んだ月（先月）の記録として保存される：「○月時点」の表示と、今月の未入力バナー
  await page.getByText(`${pm}月時点の目標との差`).waitFor()
  await page.getByText('月の記録がまだです').waitFor()
  await page.locator('section[aria-label="履歴"]').getByText(`${py}年${pm}月`, { exact: true }).waitFor()
})

await step('1 ステップ目で選んだ月より前の目標時期は選べない（目標時期の下限は、その翌月）', async () => {
  // 上の step では、すでにメイン画面に進んでいるため、設定の「目標額・目標時期」で確認する
  await page.getByRole('button', { name: '設定' }).click()
  await page.getByText('目標額・目標時期', { exact: true }).click()
  const g = layer('目標額・目標時期')
  await g.waitFor()
  const min = await g.getByLabel('目標時期').getAttribute('min')
  const [y, m] = prevYm.split('-').map(Number)
  const next = new Date(y, m, 1) // 翌月
  eq(min, `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}`, '目標時期の下限')
  await page.goBack()
  await layer('目標額・目標時期').waitFor({ state: 'detached' })
  await page.goBack()
  await layer('設定').waitFor({ state: 'detached' })
})

// ───── 設定 ─────
await step('設定を開く（右からスライド）。目標・データ・その他のグループがある', async () => {
  await page.getByRole('button', { name: '設定' }).click()
  const s = layer('設定')
  await s.waitFor()
  await page.waitForTimeout(500)
  for (const t of ['目標', 'データ', 'その他']) await s.getByRole('heading', { name: t, exact: true }).waitFor()
  for (const t of ['目標額・目標時期', '目標を見直す', '見直しの履歴', 'バックアップを書き出す', 'バックアップから読み込む', '最後に書き出した日', 'バージョン', 'すべてのデータを削除'])
    await s.getByText(t, { exact: true }).waitFor()
  eq(await s.getByText('まだありません').count(), 1, '最後に書き出した日')
  await shot('06-settings')
})

await step('下のメイン画面は操作できない（inert）。ブラウザの「戻る」で閉じる', async () => {
  eq(await page.locator('div[inert]').count(), 1, 'メインが inert')
  await page.goBack()
  await layer('設定').waitFor({ state: 'detached' })
  eq(await page.locator('div[inert]').count(), 0, 'inert が外れる')
})

await step('記録が1件だと、目標を見直す画面は「開始月にできる記録がありません」', async () => {
  await page.getByRole('button', { name: '設定' }).click()
  await page.getByText('目標を見直す', { exact: true }).click()
  await page.getByText('新しい開始月にできる記録がありません').waitFor()
  await shot('07-review-empty')
  await page.getByRole('button', { name: '設定' }).last().click() // 戻るボタン（ラベル「設定」）
  await layer('目標を見直す').waitFor({ state: 'detached' })
})

await step('目標額・目標時期を変更して保存できる。戻ると設定に反映される', async () => {
  await page.getByText('目標額・目標時期', { exact: true }).click()
  const g = layer('目標額・目標時期')
  await g.waitFor()
  eq(await g.getByRole('button', { name: '保存' }).isDisabled(), true, '変更前は保存が無効')
  const amt = g.getByLabel('目標額')
  // 目標時期の枠は、目標額の枠と同じ幅（親の幅いっぱいに伸びたり、はみ出したりしない）
  const wAmt = await amt.evaluate((el) => Math.round(el.getBoundingClientRect().width))
  const wYm = await g.getByLabel('目標時期').evaluate((el) => Math.round(el.getBoundingClientRect().width))
  eq(wYm, wAmt, '目標時期の枠の幅 = 目標額の枠の幅')
  const inCard = await g.getByLabel('目標時期').evaluate((el) => {
    const r = el.getBoundingClientRect()
    const c = el.closest('div.rounded-card').getBoundingClientRect()
    return r.left >= c.left && r.right <= c.right
  })
  eq(inCard, true, '目標時期の枠がカードの中に収まっている')
  // iPhone の Safari で、月入力欄が中身の幅に引っ張られて伸びないよう、幅を縛る指定が効いている
  const css = await g.getByLabel('目標時期').evaluate((el) => {
    const s = getComputedStyle(el)
    return { minWidth: s.minWidth, maxWidth: s.maxWidth, boxSizing: s.boxSizing }
  })
  eq(css.minWidth, '0px', 'min-width')
  eq(css.boxSizing, 'border-box', 'box-sizing')
  if (css.maxWidth !== '100%') throw new Error(`max-width: ${css.maxWidth}`)
  await amt.fill('')
  await amt.pressSequentially('3000000')
  await page.waitForTimeout(300)
  await shot('08-goal-edit')
  eq(await g.getByRole('button', { name: '保存' }).isDisabled(), false, '変更後は保存が有効')
  await g.getByRole('button', { name: '保存' }).click()
  await page.getByRole('status').filter({ hasText: '目標を更新しました' }).waitFor()
  await layer('設定').getByText('300万円・', { exact: false }).waitFor()
})

// ───── デモデータで見直し・バックアップ ─────
await page.goto(`${base}/?demo=1&standalone=1`)
await page.waitForSelector('h1')
await page.waitForTimeout(500)

await step('目標の見直し：開始月を選び、プレビューを見て、確定すると区間が増える', async () => {
  await page.getByRole('button', { name: '設定' }).click()
  await layer('設定').getByText('見直しの履歴', { exact: true }).waitFor()
  const before = await layer('設定').getByText(/^\d+件$/).innerText()
  await layer('設定').getByText('目標を見直す', { exact: true }).click()
  const r = layer('目標を見直す')
  await r.waitFor()
  await r.getByLabel('1. 新しい開始月').waitFor()
  await r.getByText('開始額は、その月の評価額').waitFor()
  await r.getByText('過去（当時のカーブのまま）').waitFor()
  await r.getByText('過去の差額は変わりません。').waitFor()
  const amt = r.getByLabel('目標額')
  await amt.fill('')
  await amt.pressSequentially('15000000')
  await page.waitForTimeout(400)
  await shot('09-review')
  await r.getByRole('button', { name: 'この内容で見直す' }).click()
  await page.getByRole('status').filter({ hasText: '目標を見直しました' }).waitFor()
  const after = await layer('設定').getByText(/^\d+件$/).innerText()
  if (before === after) throw new Error(`区間が増えていない: ${before} → ${after}`)
})

await step('見直しの履歴：区間が一覧になり、現在の区間に印がつく', async () => {
  await layer('設定').getByText('見直しの履歴', { exact: true }).click()
  const h = layer('見直しの履歴')
  await h.waitFor()
  await h.getByText('現在', { exact: true }).waitFor()
  await h.getByText('過去の月の差額は、その当時の区間のカーブのまま固定されています。').waitFor()
  await page.waitForTimeout(300)
  await shot('10-review-history')
  await page.goBack()
  // 閉じるアニメーションが終わる前に次の操作をすると、クリックが重なった画面に遮られることがある
  await layer('見直しの履歴').waitFor({ state: 'detached' })
})

let downloadPath = null
await step('バックアップを書き出す：ファイル名 dc-backup-YYYY-MM-DD.json、最終書き出し日が更新される', async () => {
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    layer('設定').getByText('バックアップを書き出す', { exact: true }).click(),
  ])
  if (!/^dc-backup-\d{4}-\d{2}-\d{2}\.json$/.test(download.suggestedFilename())) throw new Error(download.suggestedFilename())
  downloadPath = join(tmpdir(), `dc-e2e-${Date.now()}.json`)
  await download.saveAs(downloadPath)
  await page.getByRole('status').filter({ hasText: 'バックアップをダウンロードしました' }).waitFor()
  eq(await layer('設定').getByText('まだありません').count(), 0, '最終書き出し日が更新')
})

await step('壊れたファイルを読み込むと理由が出て、今のデータは変わらない', async () => {
  const bad = join(tmpdir(), `dc-e2e-bad-${Date.now()}.json`)
  writeFileSync(bad, 'これはJSONではありません')
  await layer('設定').locator('input[type=file]').setInputFiles(bad)
  await dlg().waitFor()
  await dlg().getByText('読み込めませんでした').waitFor()
  await dlg().getByText('JSON の形式ではありません').waitFor()
  await dlg().getByText('今のデータは変更されていません').waitFor()
  await shot('11-import-error')
  await dlg().getByRole('button', { name: 'OK' }).click()
  await dlg().waitFor({ state: 'detached' })
})

await step('読み込み前に「記録N件・目標…で置き換えます」と内容を見せ、キャンセルできる', async () => {
  await layer('設定').locator('input[type=file]').setInputFiles(downloadPath)
  await dlg().waitFor()
  await dlg().getByText(/記録\d+件・目標[\d,]+万円/).waitFor()
  await shot('12-import-confirm')
  await dlg().getByRole('button', { name: 'キャンセル' }).click()
  await dlg().waitFor({ state: 'detached' })
  await page.getByRole('status').filter({ hasText: 'バックアップから読み込みました' }).waitFor({ state: 'detached', timeout: 500 }).catch(() => {})
})

await step('置き換えを確定すると、トーストが出る', async () => {
  await layer('設定').locator('input[type=file]').setInputFiles(downloadPath)
  await dlg().waitFor()
  await dlg().getByRole('button', { name: '置き換える' }).click()
  await page.getByRole('status').filter({ hasText: 'バックアップから読み込みました' }).waitFor()
})

await step('すべてのデータを削除：2 段階の確認のあと、初回起動の画面に戻る', async () => {
  await layer('設定').getByText('すべてのデータを削除', { exact: true }).click()
  await dlg().getByText('すべてのデータを削除しますか？').waitFor()
  await dlg().getByRole('button', { name: '削除に進む' }).click()
  await dlg().getByText('本当に削除しますか？').waitFor()
  await shot('13-wipe-confirm2')
  // 1 段階目で止めても消えない（キャンセル）
  await dlg().getByRole('button', { name: 'キャンセル' }).click()
  await dlg().waitFor({ state: 'detached' })
  await layer('設定').waitFor()
  await layer('設定').getByText('すべてのデータを削除', { exact: true }).click()
  await dlg().getByRole('button', { name: '削除に進む' }).click()
  await dlg().getByRole('button', { name: 'すべて削除する' }).click()
  await page.getByRole('heading', { name: '今の記録を入れましょう' }).waitFor()
})

await step('コンソールエラーがない', async () => {
  const real = errors.filter((e) => !/favicon/.test(e))
  if (real.length) throw new Error(real[0])
})

await browser.close()
const failed = results.filter((r) => !r.ok).length
console.log(`\n${results.length - failed}/${results.length} 件成功`)
process.exit(failed ? 1 : 0)
