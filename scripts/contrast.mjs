// 主要な色の組み合わせのコントラスト比（WCAG）を計算して表示する。
// 使い方: npm run contrast   /   4.5:1 未満があれば終了コード 1
// 値は src/styles/tokens.css と同期させること。

const themes = {
  light: {
    bg: '#F5F5F7',
    surface: '#FFFFFF',
    surface2: '#F2F2F7',
    text: '#1D1D1F',
    sub: '#6E6E73',
    accent: '#3B5BDB',
    onAccent: '#FFFFFF',
    invested: '#8E8E93',
    ahead: '#1B7632',
    behind: '#BF3000',
    delete: '#D70015',
    onDelete: '#FFFFFF',
  },
  dark: {
    bg: '#000000',
    surface: '#1C1C1E',
    surface2: '#2C2C2E',
    text: '#F5F5F7',
    sub: '#98989D',
    accent: '#748FFC',
    onAccent: '#000000',
    invested: '#8E8E93',
    ahead: '#30D158',
    behind: '#FF9F0A',
    delete: '#FF453A',
    onDelete: '#000000',
  },
}

const BADGE_ALPHA = 0.12

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const lum = ([r, g, b]) => {
  const f = (v) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
}
const ratio = (a, b) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}
const mix = (fg, bg, alpha) => fg.map((v, i) => Math.round(v * alpha + bg[i] * (1 - alpha)))

let failed = false
for (const [name, t] of Object.entries(themes)) {
  const c = Object.fromEntries(Object.entries(t).map(([k, v]) => [k, hex(v)]))
  const badge = (k) => mix(c[k], c.surface, BADGE_ALPHA)
  const rows = [
    // [label, fg, bg, 必要比]
    ['text / bg', c.text, c.bg, 4.5],
    ['text / surface', c.text, c.surface, 4.5],
    ['sub / bg', c.sub, c.bg, 4.5],
    ['sub / surface', c.sub, c.surface, 4.5],
    ['accent / surface', c.accent, c.surface, 4.5],
    ['onAccent / accent', c.onAccent, c.accent, 4.5],
    ['ahead / surface', c.ahead, c.surface, 4.5],
    ['ahead / bg', c.ahead, c.bg, 4.5],
    ['ahead / ahead-badge', c.ahead, badge('ahead'), 4.5],
    ['behind / surface', c.behind, c.surface, 4.5],
    ['behind / bg', c.behind, c.bg, 4.5],
    ['behind / behind-badge', c.behind, badge('behind'), 4.5],
    ['delete / surface', c.delete, c.surface, 4.5],
    ['onDelete / delete (削除ボタンの文字)', c.onDelete, c.delete, 4.5],
    // 入力欄・ボタン・セグメントの背景（surface-2）の上の文字
    ['text / surface-2', c.text, c.surface2, 4.5],
    ['sub / surface-2', c.sub, c.surface2, 4.5],
    ['behind / surface-2', c.behind, c.surface2, 4.5],
    // プレースホルダー（前月の値）は sub 色。入力済みの値（text 色）とは濃さで区別できる
    // 注意：delete は surface-2 の上では使わない（ダークで 4.09:1 になるため、背景は surface にする）
    ['invested / surface (線)', c.invested, c.surface, 3],
  ]
  console.log(`\n[${name}]`)
  for (const [label, fg, bg, need] of rows) {
    const r = ratio(fg, bg)
    const ok = r >= need
    if (!ok) failed = true
    console.log(`${ok ? 'OK  ' : 'NG  '}${r.toFixed(2).padStart(6)}  (必要 ${need})  ${label}`)
  }
}
process.exit(failed ? 1 : 0)
