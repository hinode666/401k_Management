import { describe, expect, it } from 'vitest'
import { appDataSchema, type AppData } from './schema'

const sample: AppData = {
  version: 1,
  records: [
    { ym: '2026-03', invested: 900_000, value: 1_000_000 },
    { ym: '2026-04', invested: 920_000, value: 1_030_000 },
    { ym: '2027-04', invested: 1_100_000, value: 1_500_000 },
  ],
  goal: { amount: 6_000_000, ym: '2037-04' },
  segments: [
    { startYm: '2026-03', startValue: 1_000_000, targetYm: '2036-03', targetAmount: 5_000_000 },
    { startYm: '2027-04', startValue: 1_500_000, targetYm: '2037-04', targetAmount: 6_000_000 },
  ],
}

const clone = (): AppData => JSON.parse(JSON.stringify(sample)) as AppData

describe('appDataSchema', () => {
  it('JSON の書き出し → 読み込みで、データが完全に元どおりになる', () => {
    const restored = appDataSchema.parse(JSON.parse(JSON.stringify(sample)))
    expect(restored).toEqual(sample)
  })

  it('記録が空でも読み込める', () => {
    const d = clone()
    d.records = []
    d.segments = [d.segments[0]!]
    d.goal = { amount: 5_000_000, ym: '2036-03' }
    expect(appDataSchema.parse(d)).toEqual(d)
  })

  it('未知のキーは取り除かれる', () => {
    const d = { ...clone(), extra: 'x' }
    expect(appDataSchema.parse(d)).toEqual(sample)
  })

  it('goal が最後の区間と一致しないと拒否する', () => {
    const d = clone()
    d.goal = { amount: 1, ym: '2037-04' }
    expect(appDataSchema.safeParse(d).success).toBe(false)
  })

  it('同じ月の記録の重複を拒否する', () => {
    const d = clone()
    d.records.push({ ym: '2026-03', invested: 1, value: 1 })
    expect(appDataSchema.safeParse(d).success).toBe(false)
  })

  it('区間が昇順でないと拒否する', () => {
    const d = clone()
    d.segments.reverse()
    expect(appDataSchema.safeParse(d).success).toBe(false)
  })

  it('小数・負数の金額を拒否する', () => {
    const frac = clone()
    frac.records[0]!.value = 1.5
    expect(appDataSchema.safeParse(frac).success).toBe(false)
    const neg = clone()
    neg.records[0]!.invested = -1
    expect(appDataSchema.safeParse(neg).success).toBe(false)
  })

  it('開始額 0・目標時期が開始月以前の区間を拒否する', () => {
    const zero = clone()
    zero.segments[0]!.startValue = 0
    expect(appDataSchema.safeParse(zero).success).toBe(false)
    const order = clone()
    order.segments[0]!.targetYm = '2026-03'
    expect(appDataSchema.safeParse(order).success).toBe(false)
  })

  it('version が違う（新しすぎる）データを拒否する', () => {
    const d = { ...clone(), version: 2 }
    expect(appDataSchema.safeParse(d).success).toBe(false)
  })

  it('不正な年月・範囲外の年を拒否する', () => {
    const bad = clone()
    bad.records[0]!.ym = '2026-13'
    expect(appDataSchema.safeParse(bad).success).toBe(false)
    const old = clone()
    old.records[0]!.ym = '0000-01'
    expect(appDataSchema.safeParse(old).success).toBe(false)
  })

  it('2区間目の開始点に記録がない・開始額が記録と違うと拒否する', () => {
    const noRecord = clone()
    noRecord.records = noRecord.records.filter((r) => r.ym !== '2027-04')
    expect(appDataSchema.safeParse(noRecord).success).toBe(false)
    const mismatch = clone()
    mismatch.segments[1]!.startValue = 1_400_000
    expect(appDataSchema.safeParse(mismatch).success).toBe(false)
  })

  it('区間が0件だと拒否する', () => {
    const d = clone()
    d.segments = []
    expect(appDataSchema.safeParse(d).success).toBe(false)
  })
})
