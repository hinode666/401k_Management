import { describe, expect, it } from 'vitest'
import { targetForMonth } from './curve'
import { createInitialData, reviseGoal, upsertRecord } from './data'
import { minTargetYm, previewGoalChange, previewRate, previewRevision, reviewCandidates } from './goalPlan'
import { addMonths } from './month'

function sample() {
  let d = createInitialData({ ym: '2026-01', invested: 100_000, value: 1_000_000 }, { amount: 2_000_000, ym: '2036-01' })
  for (let k = 1; k <= 12; k++) {
    d = upsertRecord(d, { ym: addMonths('2026-01', k), invested: 100_000 + k * 10_000, value: 1_000_000 + k * 20_000 })
  }
  return d
}

describe('previewRate', () => {
  const base = { startYm: '2026-01', startValue: 1_000_000 }

  it('必要成長率（年率）を計算する', () => {
    const p = previewRate({ ...base, targetYm: '2036-01', targetAmount: 2_000_000 })
    expect(p.ok).toBe(true)
    if (p.ok) {
      expect(p.rate).toBeCloseTo(Math.pow(2, 1 / 10) - 1, 6)
      expect(p.months).toBe(120)
      expect(p.high).toBe(false)
    }
  })

  it('年率 15% を超えると high', () => {
    const p = previewRate({ ...base, targetYm: '2028-01', targetAmount: 3_000_000 })
    expect(p.ok && p.high).toBe(true)
  })

  it('入力が足りないときは empty', () => {
    expect(previewRate({ ...base, targetYm: null, targetAmount: 1 })).toEqual({ ok: false, issue: 'empty' })
    expect(previewRate({ ...base, targetYm: '2030-01', targetAmount: null })).toEqual({ ok: false, issue: 'empty' })
  })

  it('不正な入力は理由つきで拒否する', () => {
    expect(previewRate({ ...base, targetYm: '2026-01', targetAmount: 5 })).toMatchObject({ ok: false, issue: 'target-order' })
    expect(previewRate({ ...base, startValue: 0, targetYm: '2030-01', targetAmount: 5 })).toMatchObject({ ok: false, issue: 'start-value' })
    expect(previewRate({ ...base, targetYm: '2030-01', targetAmount: 0 })).toMatchObject({ ok: false, issue: 'target-amount' })
  })
})

describe('reviewCandidates', () => {
  it('最後の区間の開始月より後の記録だけ（新しい月が先）', () => {
    const c = reviewCandidates(sample())
    expect(c[0]!.ym).toBe('2027-01')
    expect(c[c.length - 1]!.ym).toBe('2026-02')
    expect(c.some((r) => r.ym === '2026-01')).toBe(false)
  })

  it('見直し後は、その開始月以前は候補に出ない', () => {
    const d = reviseGoal(sample(), { startYm: '2026-07', targetYm: '2037-01', targetAmount: 3_000_000 })
    const c = reviewCandidates(d)
    expect(c.map((r) => r.ym)).toEqual(['2027-01', '2026-12', '2026-11', '2026-10', '2026-09', '2026-08'])
  })

  it('候補がなければ空', () => {
    const d = createInitialData({ ym: '2026-01', invested: 1, value: 1_000_000 }, { amount: 2_000_000, ym: '2036-01' })
    expect(reviewCandidates(d)).toEqual([])
  })
})

describe('previewGoalChange / previewRevision', () => {
  it('目標の変更：goal と最後の区間が更新された新データを返し、元は変えない', () => {
    const d = sample()
    const p = previewGoalChange(d, { amount: 3_000_000, ym: '2040-01' })!
    expect(p.goal).toEqual({ amount: 3_000_000, ym: '2040-01' })
    expect(d.goal.amount).toBe(2_000_000)
  })

  it('不正な目標は null', () => {
    expect(previewGoalChange(sample(), { amount: 3_000_000, ym: '2026-01' })).toBeNull()
  })

  it('見直し：過去の月の目標額は変わらず、開始額はその月の運用額', () => {
    const d = sample()
    const p = previewRevision(d, { startYm: '2026-07', targetYm: '2037-01', targetAmount: 3_000_000 })!
    expect(p.segments).toHaveLength(2)
    expect(p.segments[1]!.startValue).toBe(1_120_000)
    for (let k = 0; k < 6; k++) {
      const ym = addMonths('2026-01', k)
      expect(targetForMonth(p.segments, ym)).toBe(targetForMonth(d.segments, ym))
    }
  })

  it('記録のない月・過去の月は null', () => {
    expect(previewRevision(sample(), { startYm: '2030-01', targetYm: '2037-01', targetAmount: 3_000_000 })).toBeNull()
    expect(previewRevision(sample(), { startYm: '2026-01', targetYm: '2037-01', targetAmount: 3_000_000 })).toBeNull()
  })
})

describe('minTargetYm', () => {
  it('開始月の翌月', () => {
    expect(minTargetYm('2026-12')).toBe('2027-01')
  })
})
