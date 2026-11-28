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
]

const browser = await engine.launch()
for (const scheme of ['light', 'dark']) {
  for (const c of cases) {
    const ctx = await browser.newContext({ ...devices['iPhone 15'], colorScheme: scheme })
    const page = await ctx.newPage()
    await page.goto(`${base}/${c.q}`)
    await page.waitForSelector('h1')
    await page.waitForTimeout(1200)
    await page.screenshot({ path: `${out}/${c.name}-${scheme}.png`, fullPage: true })
    await ctx.close()
  }
}
await browser.close()
console.log('done:', out)
