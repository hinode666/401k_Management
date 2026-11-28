import { describe, expect, it } from 'vitest'
import { targetForMonth } from './curve'
import { createInitialData, upsertRecord } from './data'
import type { AppData } from './schema'
import { backupReminderDue, summarize } from './summary'

function build(): AppData {
  let d = createInitialData(
    { ym: '2026-03', invested: 900_000, value: 1_000_000 },
    { amount: 5_000_000, ym: '2036-03' },
  )
  d = upsertRecord(d, { ym: '2026-10', invested: 1_000_000, value: 1_200_000 })
  return d
}

describe('summarize', () => {
  it('記録がなければ null', () => {
    const d = { ...build(), records: [] }
    expect(summarize(d)).toBeNull()
  })

  it('最新の記録の月を基準にし、差額・損益・進捗を計算する', () => {
    const d = build()
    const s = summarize(d, new Date(2026, 9, 15))!
    expect(s.ym).toBe('2026-10')
    expect(s.isCurrentMonth).toBe(true)
    expect(s.missingCurrent).toBe(false)
    expect(s.target).toBeCloseTo(targetForMonth(d.segments, '2026-10')!, 6)
    expect(s.gap).toBeCloseTo(1_200_000 - s.target!, 6)
    expect(s.pnl).toBe(200_000)
    expect(s.pnlRate).toBeCloseTo(0.2, 10)
    expect(s.progress).toBeCloseTo(0.24, 10)
  })

  it('今月分が未入力なら、前月以前の最新の記録を使い、未入力と分かる', () => {
    const s = summarize(build(), new Date(2026, 10, 27))!
    expect(s.ym).toBe('2026-10')
    expect(s.isCurrentMonth).toBe(false)
    expect(s.missingCurrent).toBe(true)
  })

  it('投資額が 0 のとき損益率は null', () => {
    const d = upsertRecord(build(), { ym: '2026-10', invested: 0, value: 1_200_000 })
    expect(summarize(d, new Date(2026, 9, 1))!.pnlRate).toBeNull()
  })

  it('目標時期を過ぎたか', () => {
    expect(summarize(build(), new Date(2036, 2, 1))!.pastGoal).toBe(false)
    expect(summarize(build(), new Date(2036, 3, 1))!.pastGoal).toBe(true)
  })

  it('必要成長率は、現在の区間の年率で、高いと判定できる', () => {
    const low = summarize(
      createInitialData({ ym: '2026-03', invested: 1, value: 1_000_000 }, { amount: 2_000_000, ym: '2036-03' }),
      new Date(2026, 2, 1),
    )!
    expect(low.requiredRate).toBeCloseTo(Math.pow(2, 1 / 10) - 1, 6)
    expect(low.highRate).toBe(false)
    const high = summarize(
      createInitialData({ ym: '2026-03', invested: 1, value: 1_000_000 }, { amount: 50_000_000, ym: '2030-03' }),
      new Date(2026, 2, 1),
    )!
    expect(high.highRate).toBe(true)
  })
})

describe('backupReminderDue', () => {
  const d = build()
  it('書き出しから90日以内なら出さない', () => {
    expect(backupReminderDue(d, '2026-10-01T00:00:00Z', new Date('2026-11-27T00:00:00Z'))).toBe(false)
  })
  it('90日を超えたら出す', () => {
    expect(backupReminderDue(d, '2026-08-01T00:00:00Z', new Date('2026-11-27T00:00:00Z'))).toBe(true)
  })
  it('一度も書き出していなければ、最初の記録から3か月以上で出す', () => {
    expect(backupReminderDue(d, null, new Date(2026, 4, 1))).toBe(false)
    expect(backupReminderDue(d, null, new Date(2026, 5, 1))).toBe(true)
  })
  it('壊れた日時は「出す」側に倒す', () => {
    expect(backupReminderDue(d, 'xxx', new Date(2026, 5, 1))).toBe(true)
  })
  it('記録がなければ出さない', () => {
    expect(backupReminderDue({ ...d, records: [] }, null, new Date(2030, 0, 1))).toBe(false)
  })
})
