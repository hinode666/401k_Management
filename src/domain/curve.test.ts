import { describe, expect, it } from 'vitest'
import {
  addSegment,
  annualRate,
  gapForMonth,
  goalFromSegments,
  HIGH_RATE_THRESHOLD,
  isHighRate,
  isPastGoal,
  monthlyRate,
  segmentAnnualRate,
  segmentFor,
  targetForMonth,
  targetInSegment,
  validateSegment,
} from './curve'
import { addMonths, diffMonths } from './month'
import type { Segment } from './schema'

const seg1: Segment = {
  startYm: '2026-03',
  startValue: 1_000_000,
  targetYm: '2036-03',
  targetAmount: 5_000_000,
}
const seg2: Segment = {
  startYm: '2027-04',
  startValue: 1_500_000,
  targetYm: '2037-04',
  targetAmount: 6_000_000,
}

describe('目標カーブ', () => {
  it('m = 0 で S に、m = n で T に一致する（誤差1円未満）', () => {
    const n = diffMonths(seg1.startYm, seg1.targetYm)
    expect(Math.abs(targetInSegment(seg1, seg1.startYm) - seg1.startValue)).toBeLessThan(1)
    expect(Math.abs(targetInSegment(seg1, seg1.targetYm) - seg1.targetAmount)).toBeLessThan(1)
    expect(n).toBe(120)
  })

  it('年をまたぐ短い区間でも S と T に一致する', () => {
    const s: Segment = { startYm: '2026-12', startValue: 777_777, targetYm: '2027-02', targetAmount: 800_001 }
    expect(Math.abs(targetInSegment(s, '2026-12') - 777_777)).toBeLessThan(1)
    expect(Math.abs(targetInSegment(s, '2027-02') - 800_001)).toBeLessThan(1)
  })

  it('年率は (1 + r)^12 − 1', () => {
    const r = monthlyRate(1_000_000, 2_000_000, 12)
    expect(annualRate(r)).toBeCloseTo(1, 10)
    expect(segmentAnnualRate({ startYm: '2026-01', startValue: 1_000_000, targetYm: '2027-01', targetAmount: 2_000_000 })).toBeCloseTo(1, 10)
  })

  it('monthlyRate は 0 以下の入力で例外', () => {
    expect(() => monthlyRate(0, 100, 10)).toThrow()
    expect(() => monthlyRate(100, 100, 0)).toThrow()
    expect(() => monthlyRate(100, 0, 10)).toThrow()
  })

  it('年率が閾値を超えると高いと判定する', () => {
    expect(isHighRate(HIGH_RATE_THRESHOLD)).toBe(false)
    expect(isHighRate(HIGH_RATE_THRESHOLD + 0.001)).toBe(true)
  })
})

describe('区間の選択', () => {
  const segs = [seg1, seg2]

  it('最初の区間より前の月には目標がない', () => {
    expect(segmentFor(segs, '2026-02')).toBeNull()
    expect(targetForMonth(segs, '2026-02')).toBeNull()
    expect(gapForMonth(segs, '2026-02', 900_000)).toBeNull()
  })

  it('区間の境界月：startYm 当月から新しい区間の式を使う', () => {
    expect(segmentFor(segs, '2027-03')).toBe(seg1)
    expect(segmentFor(segs, '2027-04')).toBe(seg2)
    expect(segmentFor(segs, '2027-05')).toBe(seg2)
    expect(targetForMonth(segs, '2027-04')).toBeCloseTo(seg2.startValue, 6)
  })

  it('境界の直前月は前の区間の式のまま（値まで確認）', () => {
    const expected = seg1.startValue * Math.pow(1 + monthlyRate(seg1.startValue, seg1.targetAmount, 120), 12)
    expect(targetForMonth(segs, '2027-03')).toBeCloseTo(expected, 6)
  })

  it('目標時期より後は式を延長する。区間が空なら null', () => {
    const atTarget = targetForMonth([seg1], '2036-03')!
    const after = targetForMonth([seg1], '2036-04')!
    expect(atTarget).toBe(seg1.targetAmount)
    expect(after).toBeGreaterThan(atTarget)
    expect(targetForMonth([], '2026-03')).toBeNull()
  })

  it('目標月ちょうどで運用額＝目標額なら差額は厳密に 0', () => {
    expect(gapForMonth([seg1], '2036-03', seg1.targetAmount)).toBe(0)
  })

  it('最初の区間の startYm 当月は開始額', () => {
    expect(targetForMonth(segs, '2026-03')).toBeCloseTo(seg1.startValue, 6)
  })

  it('差額 = 運用額 − 目標額', () => {
    const target = targetForMonth(segs, '2026-09')!
    expect(gapForMonth(segs, '2026-09', 1_200_000)).toBeCloseTo(1_200_000 - target, 6)
  })

  it('目標時期を過ぎたかどうか', () => {
    expect(isPastGoal(segs, '2037-04')).toBe(false)
    expect(isPastGoal(segs, '2037-05')).toBe(true)
  })
})

describe('区間の追加', () => {
  it('追加しても、追加前の月の目標額は変わらない', () => {
    const before = [seg1]
    const months = Array.from({ length: 13 }, (_, i) => addMonths('2026-03', i))
    const targetsBefore = months.map((ym) => targetForMonth(before, ym))
    const after = addSegment(before, seg2)
    const targetsAfter = months.map((ym) => targetForMonth(after, ym))
    expect(targetsAfter).toEqual(targetsBefore)
    expect(after).toHaveLength(2)
    expect(before).toHaveLength(1)
  })

  it('追加後は新しい区間の月から新しい式になる', () => {
    const after = addSegment([seg1], seg2)
    expect(targetForMonth(after, '2027-04')).toBeCloseTo(seg2.startValue, 6)
  })

  it('3つ目の区間を足しても、1つ目・2つ目の月の目標額は変わらない', () => {
    const seg3: Segment = { startYm: '2028-01', startValue: 2_000_000, targetYm: '2038-01', targetAmount: 7_000_000 }
    const before = [seg1, seg2]
    const months = Array.from({ length: 22 }, (_, i) => addMonths('2026-03', i))
    const after = addSegment(before, seg3)
    expect(months.map((ym) => targetForMonth(after, ym))).toEqual(months.map((ym) => targetForMonth(before, ym)))
  })

  it('最後の区間より前、または同じ月の開始は拒否する（置き換え不可）', () => {
    expect(() => addSegment([seg1, seg2], { ...seg2, startYm: '2026-12' })).toThrow()
    expect(() => addSegment([seg1, seg2], { ...seg2, startValue: 1_600_000 })).toThrow()
  })

  it('goalFromSegments は最後の区間の目標を返す', () => {
    expect(goalFromSegments([seg1, seg2])).toEqual({ amount: 6_000_000, ym: '2037-04' })
    expect(() => goalFromSegments([])).toThrow()
  })

  it('不正な区間は拒否する', () => {
    expect(() => addSegment([seg1], { ...seg2, startValue: 0 })).toThrow()
  })
})

describe('入力チェック', () => {
  const ok = { startYm: '2026-03', startValue: 1, targetYm: '2026-04', targetAmount: 2 }

  it('正しい入力は問題なし', () => {
    expect(validateSegment(ok)).toEqual([])
  })

  it('開始額 0 を拒否する', () => {
    expect(validateSegment({ ...ok, startValue: 0 })).toContain('start-value')
  })

  it('targetYm が startYm 以前を拒否する', () => {
    expect(validateSegment({ ...ok, targetYm: '2026-03' })).toContain('target-order')
    expect(validateSegment({ ...ok, targetYm: '2026-02' })).toContain('target-order')
  })

  it('目標額 0 以下・非数値を拒否する', () => {
    expect(validateSegment({ ...ok, targetAmount: 0 })).toContain('target-amount')
    expect(validateSegment({ ...ok, targetAmount: Number.NaN })).toContain('target-amount')
  })
})
