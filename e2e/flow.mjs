// 記録の入力・上書き・編集・削除の操作を、実際のブラウザ（iPhone サイズ）で通して確認する。
// 使い方: 開発サーバーを起動してから  node e2e/flow.mjs [ベースURL]
// 失敗があれば終了コード 1。途中のスクリーンショットは test-results/flow に保存する。
import { mkdirSync } from 'node:fs'
import { chromium, devices } from '@playwright/test'

const base = process.argv[2] ?? 'http://localhost:5199'
const out = 'test-results/flow'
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
function expectEq(actual, expected, what) {
  if (actual !== expected) throw new Error(`${what}: 期待 ${JSON.stringify(expected)} / 実際 ${JSON.stringify(actual)}`)
}

const scheme = process.env.SCHEME ?? 'light'
const browser = await chromium.launch()
const ctx = await browser.newContext({ ...devices['iPhone 15'], colorScheme: scheme, locale: 'ja-JP' })
const page = await ctx.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))

await page.goto(`${base}/?demo=missing&standalone=1`)
await page.waitForSelector('h1')
await page.waitForTimeout(800)

const sheet = page.getByRole('dialog')
const toast = page.getByRole('status').filter({ hasText: '記録しました' })
const historyRows = () => page.locator('section[aria-label="履歴"] li')

await step('固定ボタンが「今月の記録を入力」で、バナーも出ている', async () => {
  await page.getByRole('button', { name: '今月の記録を入力' }).waitFor()
  await page.getByText('月の記録がまだです').waitFor()
})

const beforeCount = await historyRows().count()

await step('入力シートが開き、金額欄は数字キーボード・16px 以上', async () => {
  await page.getByRole('button', { name: '今月の記録を入力' }).click()
  await sheet.waitFor()
  const inv = page.getByLabel('投資額（累計）')
  expectEq(await inv.getAttribute('inputmode'), 'numeric', 'inputmode')
  const fs = await inv.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))
  if (fs < 16) throw new Error(`フォントサイズ ${fs}px`)
  await page.waitForTimeout(400)
  await page.screenshot({ path: `${out}/01-sheet-empty-${scheme}.png` })
})

await step('入力中に3桁カンマが入り、キャレットが保たれる', async () => {
  const inv = page.getByLabel('投資額（累計）')
  await inv.click()
  await inv.pressSequentially('1234567')
  expectEq(await inv.inputValue(), '1,234,567', '全部入力')
  // 先頭から 1 桁目の後ろにキャレットを置いて 9 を入力 → 19,234,567、続けて 0 → 190,234,567
  await inv.evaluate((el) => el.setSelectionRange(1, 1))
  await page.keyboard.type('9')
  expectEq(await inv.inputValue(), '19,234,567', '途中に挿入')
  await page.keyboard.type('0')
  expectEq(await inv.inputValue(), '190,234,567', '続けて挿入（キャレット維持）')
  await inv.fill('')
  await inv.pressSequentially('1500000')
})

await step('運用額の下に万円換算と前月比が出る', async () => {
  const val = page.getByLabel('運用額（評価額）')
  await val.click()
  await val.pressSequentially('1700000')
  expectEq(await val.inputValue(), '1,700,000', '運用額')
  await page.getByText('170.0万円・前月比').waitFor()
})

await step('前月比が30%超なら桁の確認の注意が出る', async () => {
  const val = page.getByLabel('運用額（評価額）')
  await val.fill('')
  await val.pressSequentially('17000000')
  await page.getByText('以上変わっています。桁を確認してください').first().waitFor()
  await page.screenshot({ path: `${out}/02-sheet-warning-${scheme}.png` })
  await val.fill('')
  await val.pressSequentially('1700000')
})

await step('保存するとシートが閉じ、トースト「記録しました」と履歴が増える', async () => {
  await page.getByRole('button', { name: '保存', exact: true }).click()
  await sheet.waitFor({ state: 'detached' })
  await toast.waitFor()
  await page.screenshot({ path: `${out}/03-saved-toast-${scheme}.png` })
  await page.waitForTimeout(900)
  expectEq(await historyRows().count(), beforeCount + 1, '履歴の件数')
  await page.getByRole('button', { name: '記録を追加' }).waitFor()
})

await step('ヒーローが今月（11月）の表示になる', async () => {
  const label = await page.locator('section[aria-label="目標との差"] p').first().innerText()
  if (label.includes('時点')) throw new Error(`まだ「時点」表示: ${label}`)
})

await step('履歴の行をタップすると編集シート（年月は固定・全桁表示・削除ボタンあり）', async () => {
  await historyRows().first().getByRole('button').first().click()
  await sheet.waitFor()
  await page.getByRole('heading', { name: '記録を編集' }).waitFor()
  expectEq(await page.getByLabel('年月').isDisabled(), true, '年月が固定')
  expectEq(await page.getByLabel('運用額（評価額）').inputValue(), '1,700,000', '全桁')
  await page.getByRole('button', { name: 'この記録を削除' }).waitFor()
  await page.waitForTimeout(400)
  await page.screenshot({ path: `${out}/04-edit-${scheme}.png` })
})

await step('編集して保存すると、上書き確認は出ずに更新される', async () => {
  const val = page.getByLabel('運用額（評価額）')
  await val.fill('')
  await val.pressSequentially('1720000')
  await page.getByRole('button', { name: '保存', exact: true }).click()
  await sheet.waitFor({ state: 'detached' })
  await page.waitForTimeout(900)
  await page.getByText('172.0万').first().waitFor()
})

await step('同じ月を新規入力すると、記録済みと分かり、上書き確認に旧値→新値が出る', async () => {
  await page.getByRole('button', { name: '記録を追加' }).click()
  await sheet.waitFor()
  await page.getByText('は記録済みです。保存すると上書きします').waitFor()
  const val = page.getByLabel('運用額（評価額）')
  expectEq(await val.inputValue(), '1,720,000', '記録済みの値が入る')
  await val.fill('')
  await val.pressSequentially('1750000')
  await page.getByRole('button', { name: '保存', exact: true }).click()
  const dlg = page.getByRole('alertdialog')
  await dlg.waitFor()
  await dlg.getByText('月の記録を上書きしますか？').waitFor()
  await dlg.getByText('1,720,000円 → ').waitFor()
  await page.waitForTimeout(300)
  await page.screenshot({ path: `${out}/05-overwrite-confirm-${scheme}.png` })
})

await step('キャンセルすると保存されない。上書きすると更新される', async () => {
  const dlg = page.getByRole('alertdialog')
  await dlg.getByRole('button', { name: 'キャンセル' }).click()
  await dlg.waitFor({ state: 'detached' })
  await sheet.waitFor() // シートは開いたまま
  await page.getByRole('button', { name: '保存', exact: true }).click()
  await dlg.waitFor()
  await dlg.getByRole('button', { name: '上書きする' }).click()
  await sheet.waitFor({ state: 'detached' })
  await page.waitForTimeout(900)
  await page.getByText('175.0万').first().waitFor()
  expectEq(await historyRows().count(), beforeCount + 1, '件数は増えない')
})

await step('左スワイプで「削除」が現れ、確認のうえ削除できる', async () => {
  const row = historyRows().nth(1)
  const box = await row.boundingBox()
  await page.mouse.move(box.x + box.width - 30, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width - 140, box.y + box.height / 2, { steps: 8 })
  await page.mouse.up()
  await page.waitForTimeout(500)
  await page.screenshot({ path: `${out}/06-swipe-${scheme}.png` })
  await row.getByRole('button', { name: '削除', exact: true }).click()
  const dlg = page.getByRole('alertdialog')
  await dlg.waitFor()
  await page.screenshot({ path: `${out}/07-delete-confirm-${scheme}.png` })
  await dlg.getByRole('button', { name: '削除する' }).click()
  await dlg.waitFor({ state: 'detached' })
  await page.waitForTimeout(600)
  expectEq(await historyRows().count(), beforeCount, '件数が減る')
})

await step('目標の見直しの開始点の月は、編集シートの削除ボタンが無効', async () => {
  // demo の見直し開始月（最初の記録から 8 か月目）の行を探す
  const rows = historyRows()
  const n = await rows.count()
  const target = rows.nth(n - 1 - 8)
  await target.getByRole('button').first().click()
  await sheet.waitFor()
  expectEq(await page.getByRole('button', { name: 'この記録を削除' }).isDisabled(), true, '削除ボタンが無効')
  await page.getByText('目標の見直しの開始点の月のため、削除できません。').waitFor()
  await page.getByRole('button', { name: 'キャンセル' }).first().click()
  await sheet.waitFor({ state: 'detached' })
})

await step('編集シートから削除できる（確認あり）', async () => {
  await historyRows().first().getByRole('button').first().click()
  await sheet.waitFor()
  await page.getByRole('button', { name: 'この記録を削除' }).click()
  const dlg = page.getByRole('alertdialog')
  await dlg.waitFor()
  await dlg.getByRole('button', { name: '削除する' }).click()
  await sheet.waitFor({ state: 'detached' })
  await page.waitForTimeout(800)
  expectEq(await historyRows().count(), beforeCount - 1, '件数が減る')
  await page.screenshot({ path: `${out}/08-after-delete-${scheme}.png`, fullPage: true })
})

await step('コンソールエラーがない', async () => {
  const real = errors.filter((e) => !/favicon/.test(e))
  if (real.length) throw new Error(real[0])
})

await browser.close()
const failed = results.filter((r) => !r.ok).length
console.log(`\n${results.length - failed}/${results.length} 件成功`)
process.exit(failed ? 1 : 0)
