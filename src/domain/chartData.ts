/** グラフ用のデータ作り（純粋関数）。描画は components/TrendChart.tsx。 */
import { targetForMonth } from './curve'
import { addMonths, compareYm, diffMonths, type YearMonth } from './month'
import type { AppData } from './schema'

export type Period = 'year' | 'all' | 'goal'
export type BandTone = 'ahead' | 'behind'

export interface ChartRecord {
  ym: YearMonth
  /** 開始月からの月数（x 座標） */
  i: number
  value: number
  invested: number
  target: number | null
  gap: number | null
}

export interface BandPoint {
  i: number
  /** 運用額 */
  a: number
  /** 目標額 */
  b: number
}

export interface Band {
  tone: BandTone
  points: BandPoint[]
}

export interface ChartData {
  startYm: YearMonth
  endYm: YearMonth
  /** 開始月から終了月までの月数（1 以上） */
  months: number
  records: ChartRecord[]
  /** 目標カーブ（月ごと）。区間の境目でも 1 本につながる */
  target: { ym: YearMonth; i: number; v: number }[]
  /** 運用額と目標の間の塗り（上回り＝緑、下回り＝橙） */
  bands: Band[]
  /** 目標の見直しをした月（区間の開始月。最初の区間は除く） */
  markers: { ym: YearMonth; i: number }[]
  /** 記録が 1 件だけ（点 1 つ＋目標カーブ） */
  isSingle: boolean
}

export function buildChartData(data: AppData, period: Period): ChartData | null {
  if (data.records.length === 0) return null
  const sorted = [...data.records].sort((a, b) => compareYm(a.ym, b.ym))
  const first = sorted[0]!.ym
  const last = sorted[sorted.length - 1]!.ym
  const isSingle = sorted.length === 1

  let start = first
  let end = last
  if (period === 'year') start = compareYm(addMonths(last, -12), first) > 0 ? addMonths(last, -12) : first
  if (period === 'goal') end = compareYm(data.goal.ym, last) > 0 ? data.goal.ym : last
  if (isSingle && period !== 'goal') end = addMonths(last, 12)
  if (diffMonths(start, end) < 1) end = addMonths(start, 1)

  const months = diffMonths(start, end)
  const inRange = (ym: YearMonth) => compareYm(ym, start) >= 0 && compareYm(ym, end) <= 0

  const records: ChartRecord[] = sorted.filter((r) => inRange(r.ym)).map((r) => {
    const target = targetForMonth(data.segments, r.ym)
    return {
      ym: r.ym,
      i: diffMonths(start, r.ym),
      value: r.value,
      invested: r.invested,
      target,
      gap: target === null ? null : r.value - target,
    }
  })

  // 目標カーブ：最初の区間の開始月から終了月まで、月ごと
  const seg0 = data.segments[0]!.startYm
  const targetStart = compareYm(seg0, start) > 0 ? seg0 : start
  const target: ChartData['target'] = []
  for (let m = diffMonths(start, targetStart); m <= months; m++) {
    const ym = addMonths(start, m)
    const v = targetForMonth(data.segments, ym)
    if (v !== null) target.push({ ym, i: m, v })
  }

  const markers = data.segments
    .slice(1)
    .filter((s) => inRange(s.startYm))
    .map((s) => ({ ym: s.startYm, i: diffMonths(start, s.startYm) }))

  return {
    startYm: start,
    endYm: end,
    months,
    records,
    target,
    bands: buildBands(records, data),
    markers,
    isSingle,
  }
}

/** 運用額（記録の間は直線でつなぐ）と目標の差を、月ごとに見て、符号が変わる所で分割する。 */
function buildBands(records: ChartRecord[], data: AppData): Band[] {
  if (records.length < 2) return []
  const startI = records[0]!.i
  const endI = records[records.length - 1]!.i
  const ymAt = (i: number, base: YearMonth) => addMonths(base, i)
  // records[0].i を基準にした月の並び
  const baseYm = records[0]!.ym

  const valueAt = (i: number): number => {
    let k = 0
    while (k < records.length - 2 && records[k + 1]!.i <= i) k++
    const r0 = records[k]!
    const r1 = records[k + 1]!
    const f = r1.i === r0.i ? 0 : (i - r0.i) / (r1.i - r0.i)
    return r0.value + (r1.value - r0.value) * f
  }

  const pts: BandPoint[] = []
  for (let i = startI; i <= endI; i++) {
    const t = targetForMonth(data.segments, ymAt(i - startI, baseYm))
    if (t === null) continue
    pts.push({ i, a: valueAt(i), b: t })
  }

  const bands: Band[] = []
  const toneOf = (p: BandPoint): BandTone => (p.a >= p.b ? 'ahead' : 'behind')
  let current: Band | null = null
  for (let k = 0; k < pts.length; k++) {
    const p = pts[k]!
    const tone = toneOf(p)
    if (current === null) {
      current = { tone, points: [p] }
      continue
    }
    const prev = pts[k - 1]!
    if (current.tone === tone) {
      current.points.push(p)
      continue
    }
    // 符号が変わった：交点で区切る
    const d0 = prev.a - prev.b
    const d1 = p.a - p.b
    const f = d0 / (d0 - d1)
    const cross: BandPoint = {
      i: prev.i + (p.i - prev.i) * f,
      a: prev.a + (p.a - prev.a) * f,
      b: prev.b + (p.b - prev.b) * f,
    }
    current.points.push(cross)
    bands.push(current)
    current = { tone, points: [cross, p] }
  }
  if (current && current.points.length >= 2) bands.push(current)
  // 運用額と目標が重なっているだけ（面積ゼロ）の塗りは出さない
  return bands.filter((b) => b.points.length >= 2 && b.points.some((p) => Math.abs(p.a - p.b) > 1e-6))
}

export interface Streak {
  tone: 'ahead' | 'behind' | 'even'
  count: number
}

/** 最新の記録から数えて、同じ側（上／下）が何か月続いているか。 */
export function trendStreak(data: AppData): Streak | null {
  const sorted = [...data.records].sort((a, b) => compareYm(a.ym, b.ym))
  const toneOf = (value: number, ym: YearMonth): Streak['tone'] | null => {
    const t = targetForMonth(data.segments, ym)
    if (t === null) return null
    const g = Math.round(value - t)
    return g > 0 ? 'ahead' : g < 0 ? 'behind' : 'even'
  }
  let streak: Streak | null = null
  for (let k = sorted.length - 1; k >= 0; k--) {
    const r = sorted[k]!
    const tone = toneOf(r.value, r.ym)
    if (tone === null) break
    if (streak === null) streak = { tone, count: 1 }
    else if (streak.tone === tone) streak.count++
    else break
  }
  return streak
}

/** グラフ（role="img"）の要約文。 */
export function chartSummaryText(data: AppData): string {
  const s = trendStreak(data)
  if (!s) return '目標との比較はまだありません。'
  if (s.tone === 'even') return '運用額は目標どおりです。'
  const word = s.tone === 'ahead' ? '上回って' : '下回って'
  return s.count === 1
    ? `直近の記録は目標を${word}います。`
    : `運用額は目標を${s.count}か月連続で${word}います。`
}
