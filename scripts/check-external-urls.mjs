// ビルド成果物（dist）に、外部へ通信しうる http(s):// の URL が含まれていないか検査する。
// 許可リスト（いずれも通信しない文字列）：
//  - SVG の名前空間識別子
//  - React のエラーメッセージ内の案内 URL
//  - Tailwind が CSS 先頭に付けるライセンスコメント
//  - Zod が内部に持つ JSON Schema の識別子（$schema の値。読み込みはしない）
//  - Workbox がエラー文に含む説明ページの URL（案内の文字列のみ）
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

const ALLOW = [
  /^http:\/\/www\.w3\.org\//,
  /^https:\/\/react\.dev\/errors/,
  /^https:\/\/tailwindcss\.com$/,
  /^https?:\/\/json-schema\.org\/draft[-/][^\s]*$/,
  /^https:\/\/bit\.ly\/wb-[\w-]+$/,
  // Zod の URL 検証用テンプレート文字列（"http://[${ip}]"）。接続先ではない
  /^http:\/\/\[\$\{/,
]
const TEXT_EXT = /\.(html|js|css|json|webmanifest|svg|txt|map)$/

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) yield* walk(p)
    else if (TEXT_EXT.test(name)) yield p
  }
}

const found = []
for (const file of walk('dist')) {
  const text = readFileSync(file, 'utf8')
  for (const m of text.matchAll(/https?:\/\/[^\s"'`)<>\\]+/g)) {
    if (!ALLOW.some((re) => re.test(m[0]))) found.push(`${file}: ${m[0]}`)
  }
}

if (found.length > 0) {
  console.error('外部 URL が見つかりました:\n' + found.join('\n'))
  process.exit(1)
}
console.log('外部 URL なし（許可リスト以外）')
