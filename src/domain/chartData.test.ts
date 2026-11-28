import { describe, expect, it } from 'vitest'
import { buildChartData, chartSummaryText, trendStreak } from './chartData'
import { targetForMonth } from './curve'
import { createInitialData, reviseGoal, upsertRecord } from './data'
import { addMonths } from './month'
import type { AppData } from './schema'

function make(opts: { n: number; valueAt: (k: number) => number; revise?: number }): AppData {
  const first = '2026-01'
  // 最初の記録（＝目標の開始点）は常に 100万円。valueAt は 2 件目以降に使う
  let d = createInitialData(
    { ym: first, invested: 100_000, value: 1_000_000 },
    { amount: 3_000_000, ym: '2036-01' },
  )
  for (let k = 1; k < opts.n; k++) {
    d = upsertRecord(d, { ym: addMonths(first, k), invested: 100_000 + k * 10_000, value: opts.valueAt(k) })
  }
  if (opts.revise !== undefined) {
    d = reviseGoal(d, { startYm: addMonths(first, opts.revise), targetYm: '2037-01', targetAmount: 4_000_000 })
  }
  return d
}

const linear = (k: number) => 1_000_000 + k * 30_000

describe('buildChartData の範囲', () => {
  const d = make({ n: 20, valueAt: linear })

  it('記録すべて：最初の記録〜最新の記録', () => {
    const c = buildChartData(d, 'all')!
    expect(c.startYm).toBe('2026-01')
    expect(c.endYm).toBe('2027-08')
    expect(c.records).toHaveLength(20)
    expect(c.months).toBe(19)
  })

  it('直近1年：最新の記録から12か月前〜', () => {
    const c = buildChartData(d, 'year')!
    expect(c.startYm).toBe('2026-08')
    expect(c.endYm).toBe('2027-08')
    expect(c.records).toHaveLength(13)
    expect(c.records[0]!.i).toBe(0)
  })

  it('直近1年でも、記録が12か月に満たなければ最初の記録から', () => {
    const c = buildChartData(make({ n: 5, valueAt: linear }), 'year')!
    expect(c.startYm).toBe('2026-01')
  })

  it('目標まで：目標カーブを目標時期まで延ばす', () => {
    const c = buildChartData(d, 'goal')!
    expect(c.endYm).toBe('2036-01')
    expect(c.target[c.target.length - 1]!.ym).toBe('2036-01')
    expect(c.target[c.target.length - 1]!.v).toBe(3_000_000)
    expect(c.records).toHaveLength(20)
  })

  it('記録なしは null', () => {
    expect(buildChartData({ ...d, records: [] }, 'all')).toBeNull()
  })
})

describe('記録が1件だけ', () => {
  const d = make({ n: 1, valueAt: linear })
  it('点1つ＋先の目標カーブ（12か月）', () => {
    const c = buildChartData(d, 'all')!
    expect(c.isSingle).toBe(true)
    expect(c.records).toHaveLength(1)
    expect(c.endYm).toBe('2027-01')
    expect(c.target).toHaveLength(13)
    expect(c.bands).toEqual([])
  })
})

describe('目標カーブ', () => {
  it('月ごとの値が targetForMonth と一致する', () => {
    const d = make({ n: 12, valueAt: linear, revise: 6 })
    const c = buildChartData(d, 'all')!
    for (const p of c.target) expect(p.v).toBe(targetForMonth(d.segments, p.ym))
  })

  it('区間の境目でも途切れない（月が欠けない）', () => {
    const d = make({ n: 12, valueAt: linear, revise: 6 })
    const c = buildChartData(d, 'all')!
    expect(c.target.map((p) => p.i)).toEqual(Array.from({ length: 12 }, (_, i) => i))
  })
})

describe('区間のマーク', () => {
  it('見直した月にマークが付く（最初の区間は除く）', () => {
    const d = make({ n: 12, valueAt: linear, revise: 6 })
    expect(buildChartData(d, 'all')!.markers).toEqual([{ ym: '2026-07', i: 6 }])
  })
  it('表示範囲の外のマークは出さない', () => {
    const d = make({ n: 20, valueAt: linear, revise: 2 })
    expect(buildChartData(d, 'year')!.markers).toEqual([])
  })
})

describe('差の塗り', () => {
  it('常に上回っていれば緑の塗り1つ', () => {
    const d = make({ n: 6, valueAt: (k) => 1_500_000 + k * 50_000 })
    const c = buildChartData(d, 'all')!
    expect(c.bands).toHaveLength(1)
    expect(c.bands[0]!.tone).toBe('ahead')
  })

  it('常に下回っていれば橙の塗り1つ', () => {
    const d = make({ n: 6, valueAt: () => 1_000_000 })
    // 目標は 100万円から始まるので、2か月目以降は目標が上回る
    const c = buildChartData(d, 'all')!
    expect(c.bands.every((b) => b.tone === 'behind')).toBe(true)
  })

  it('上下が入れ替わる所で分割し、交点を共有する', () => {
    // 最初は上回り、途中から下回る
    const d = make({ n: 12, valueAt: (k) => (k < 5 ? 1_300_000 : 900_000) })
    const c = buildChartData(d, 'all')!
    expect(c.bands.map((b) => b.tone)).toEqual(['ahead', 'behind'])
    const [a, b] = c.bands as [typeof c.bands[0], typeof c.bands[0]]
    const lastA = a.points[a.points.length - 1]!
    const firstB = b.points[0]!
    expect(lastA).toEqual(firstB)
    expect(lastA.a).toBeCloseTo(lastA.b, 6) // 交点では運用額＝目標額
    expect(lastA.i).toBeGreaterThan(3)
    expect(lastA.i).toBeLessThan(5)
  })
})

describe('trendStreak / 要約文', () => {
  it('何か月連続で上回っているか', () => {
    const d = make({ n: 6, valueAt: (k) => 1_500_000 + k * 50_000 })
    // 最初の記録は目標の開始点なので差は 0。2件目以降の 5 か月が連続
    expect(trendStreak(d)).toEqual({ tone: 'ahead', count: 5 })
    expect(chartSummaryText(d)).toBe('運用額は目標を5か月連続で上回っています。')
  })
  it('1件だけのとき', () => {
    const d = make({ n: 2, valueAt: (k) => (k === 0 ? 1_000_000 : 800_000) })
    expect(trendStreak(d)).toEqual({ tone: 'behind', count: 1 })
    expect(chartSummaryText(d)).toBe('直近の記録は目標を下回っています。')
  })
  it('側が変わったら数え直す', () => {
    const d = make({ n: 12, valueAt: (k) => (k < 5 ? 1_300_000 : 900_000) })
    expect(trendStreak(d)).toEqual({ tone: 'behind', count: 7 })
  })
})
