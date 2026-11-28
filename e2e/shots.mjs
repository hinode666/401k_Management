// iPhone サイズのスクリーンショットを撮る（目視確認用。ステップ9で Playwright テストに発展させる）。
// 使い方: 開発サーバーを起動してから  node e2e/shots.mjs [出力フォルダ] [ベースURL]
import { mkdirSync } from 'node:fs'
import { chromium, devices, webkit } from '@playwright/test'

// Windows 版の WebKit はページ読み込みでクラッシュすることがあるため、BROWSER=webkit で明示したときだけ使う
const engine = process.env.BROWSER === 'webkit' ? webkit : chromium

const out = process.argv[2] ?? 'test-results/shots'
const base = process.argv[3] ?? 'http://localhost:5199'
mkdirSync(out, { recursive: true })

const cases = [
  { name: 'ahead', q: '?demo=1&standalone=1' },
  { name: 'missing', q: '?demo=missing&standalone=1' },
  { name: 'behind', q: '?demo=behind&standalone=1' },
  { name: 'past', q: '?demo=past&standalone=1' },
  { name: 'one', q: '?demo=one&standalone=1' },
  {
    name: 'mixed',
    q: '?demo=mixed&standalone=1',
    after: async (page) => {
      const svg = page.locator('svg[role="img"]')
      await svg.scrollIntoViewIfNeeded()
      await page.evaluate(() => window.scrollBy(0, 160))
      const box = await svg.boundingBox()
      // なぞり操作：グラフの途中にポインターを置く（フルページ撮影はビューポートが変わって
      // ポインターが外れるため、スクロール位置のまま撮る）
      await page.mouse.move(box.x + box.width * 0.4, box.y + 90)
      await page.waitForTimeout(300)
      await page.screenshot({ path: `${out}/mixed-scrub-${scheme}.png` })
      await page.mouse.move(2, 2)
      // 区間マークをタップ
      await page.locator('svg[role="img"] g[role="button"]').first().click()
      await page.waitForTimeout(200)
      await page.screenshot({ path: `${out}/mixed-marker-${scheme}.png`, fullPage: true })
      // 期間を切り替える
      await page.getByRole('radio', { name: '目標まで' }).click()
      await page.waitForTimeout(1200)
      await page.screenshot({ path: `${out}/mixed-goal-${scheme}.png`, fullPage: true })
      await page.getByRole('radio', { name: '直近1年' }).click()
      await page.waitForTimeout(1200)
      await page.screenshot({ path: `${out}/mixed-year-${scheme}.png`, fullPage: true })
    },
  },
]

let scheme = 'light'
const browser = await engine.launch()
for (scheme of ['light', 'dark']) {
  for (const c of cases) {
    const ctx = await browser.newContext({ ...devices['iPhone 15'], colorScheme: scheme })
    const page = await ctx.newPage()
    await page.goto(`${base}/${c.q}`)
    await page.waitForSelector('h1')
    await page.waitForTimeout(1200)
    await page.screenshot({ path: `${out}/${c.name}-${scheme}.png`, fullPage: true })
    if (c.after) await c.after(page)
    await ctx.close()
  }
}
await browser.close()
console.log('done:', out)
