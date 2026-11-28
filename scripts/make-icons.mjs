// アイコンを作る（暫定：藍色の地に、白の右肩上がりの曲線 1 本）。
// 使い方: npm run icons   → public/ に PNG と favicon.svg を書き出す。
// 差し替えるときは、下の svg() だけを書き換えるか、public/ の PNG を直接置き換える。
import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium } from '@playwright/test'

const BG = '#3B5BDB'

/** scale: 曲線の大きさ。マスク可能アイコンは外周が切り取られるので、小さめにして安全域に収める。 */
function svg(size, scale = 1) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="${BG}"/>
  <g transform="translate(256 256) scale(${scale}) translate(-256 -256)">
    <path d="M104 372 C 196 368 292 348 352 262 C 374 230 390 190 406 140"
          fill="none" stroke="#fff" stroke-width="38" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
</svg>`
}

mkdirSync('public', { recursive: true })
writeFileSync('public/favicon.svg', svg(512).replace(/ width="512" height="512"/, ''))

const targets = [
  { file: 'public/apple-touch-icon.png', size: 180, scale: 1 },
  { file: 'public/pwa-192.png', size: 192, scale: 1 },
  { file: 'public/pwa-512.png', size: 512, scale: 1 },
  { file: 'public/pwa-maskable-512.png', size: 512, scale: 0.78 },
]

const browser = await chromium.launch()
const page = await browser.newPage()
for (const t of targets) {
  await page.setViewportSize({ width: t.size, height: t.size })
  await page.setContent(`<style>html,body{margin:0}</style>${svg(t.size, t.scale)}`)
  await page.screenshot({ path: t.file, clip: { x: 0, y: 0, width: t.size, height: t.size } })
  console.log('wrote', t.file)
}
await browser.close()
