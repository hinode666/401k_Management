import { describe, expect, it } from 'vitest'
import { targetForMonth } from './curve'
import { createInitialData, removeRecord, RecordInUseError, reviseGoal, updateGoal, upsertRecord } from './data'
import { addMonths } from './month'
import { appDataSchema } from './schema'

const base = () =>
  createInitialData({ ym: '2026-03', invested: 900_000, value: 1_000_000 }, { amount: 5_000_000, ym: '2036-03' })

describe('createInitialData', () => {
  it('最初の区間は、その月・その運用額を開始点にする', () => {
    const d = base()
    expect(d.segments).toEqual([
      { startYm: '2026-03', startValue: 1_000_000, targetYm: '2036-03', targetAmount: 5_000_000 },
    ])
    expect(d.goal).toEqual({ amount: 5_000_000, ym: '2036-03' })
  })

  it('運用額 0 では作れない', () => {
    expect(() => createInitialData({ ym: '2026-03', invested: 0, value: 0 }, { amount: 5, ym: '2036-03' })).toThrow()
  })
})

describe('upsertRecord / removeRecord', () => {
  it('追加すると月の昇順に並ぶ', () => {
    let d = base()
    d = upsertRecord(d, { ym: '2026-05', invested: 1, value: 1 })
    d = upsertRecord(d, { ym: '2026-04', invested: 1, value: 1 })
    expect(d.records.map((r) => r.ym)).toEqual(['2026-03', '2026-04', '2026-05'])
  })

  it('同じ月は置き換える（重複しない）', () => {
    const d = upsertRecord(base(), { ym: '2026-03', invested: 1, value: 1_100_000 })
    expect(d.records).toHaveLength(1)
    expect(d.records[0]!.value).toBe(1_100_000)
  })

  it('削除できる', () => {
    let d = upsertRecord(base(), { ym: '2026-04', invested: 1, value: 1 })
    d = removeRecord(d, '2026-04')
    expect(d.records.map((r) => r.ym)).toEqual(['2026-03'])
  })

  it('目標の見直しの開始点の月は削除できない', () => {
    let d = upsertRecord(base(), { ym: '2027-04', invested: 1, value: 1_500_000 })
    d = reviseGoal(d, { startYm: '2027-04', targetYm: '2037-04', targetAmount: 6_000_000 })
    expect(() => removeRecord(d, '2027-04')).toThrow(RecordInUseError)
  })

  it('見直しの開始月の記録を直すと、その区間の開始額も合わせる（過去の目標は変わらない）', () => {
    let d = upsertRecord(base(), { ym: '2027-04', invested: 1, value: 1_500_000 })
    d = reviseGoal(d, { startYm: '2027-04', targetYm: '2037-04', targetAmount: 6_000_000 })
    const pastBefore = targetForMonth(d.segments, '2027-03')
    const fixed = upsertRecord(d, { ym: '2027-04', invested: 1, value: 1_520_000 })
    expect(fixed.segments[1]!.startValue).toBe(1_520_000)
    expect(targetForMonth(fixed.segments, '2027-03')).toBe(pastBefore)
    expect(appDataSchema.safeParse(fixed).success).toBe(true)
  })
})

describe('updateGoal', () => {
  it('最後の区間の目標と goal を更新する', () => {
    const d = updateGoal(base(), { amount: 8_000_000, ym: '2040-03' })
    expect(d.goal).toEqual({ amount: 8_000_000, ym: '2040-03' })
    expect(d.segments[0]!.targetAmount).toBe(8_000_000)
    expect(d.segments[0]!.targetYm).toBe('2040-03')
  })

  it('開始月以前の目標時期は拒否する', () => {
    expect(() => updateGoal(base(), { amount: 8_000_000, ym: '2026-03' })).toThrow()
  })
})

describe('reviseGoal', () => {
  const withRecords = () => {
    let d = base()
    for (let i = 1; i <= 13; i++) {
      d = upsertRecord(d, { ym: addMonths('2026-03', i), invested: 1, value: 1_000_000 + i * 20_000 })
    }
    return d
  }

  it('区間が増え、goal が同期し、開始額はその月の運用額になる', () => {
    const d = reviseGoal(withRecords(), { startYm: '2027-04', targetYm: '2037-04', targetAmount: 6_000_000 })
    expect(d.segments).toHaveLength(2)
    expect(d.segments[1]!.startValue).toBe(1_260_000)
    expect(d.goal).toEqual({ amount: 6_000_000, ym: '2037-04' })
  })

  it('過去の月の目標額は変わらない', () => {
    const before = withRecords()
    const after = reviseGoal(before, { startYm: '2027-04', targetYm: '2037-04', targetAmount: 6_000_000 })
    for (let i = 0; i < 13; i++) {
      const ym = addMonths('2026-03', i)
      expect(targetForMonth(after.segments, ym)).toBe(targetForMonth(before.segments, ym))
    }
  })

  it('記録がない月は開始点にできない', () => {
    expect(() => reviseGoal(withRecords(), { startYm: '2030-01', targetYm: '2037-04', targetAmount: 1 })).toThrow()
  })
})
