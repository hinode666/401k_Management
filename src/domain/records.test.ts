import { describe, expect, it } from 'vitest'
import { formatMonthOverMonth } from './format'
import { createInitialData, reviseGoal, upsertRecord } from './data'
import { findRecord, isSegmentStart, jumpWarning, previousRecord, validateRecordInput } from './records'
import { caretAfterDigits, digitsOnly, formatYenInput, parseYen } from './yen'

function sample() {
  let d = createInitialData({ ym: '2026-03', invested: 900_000, value: 1_000_000 }, { amount: 5_000_000, ym: '2036-03' })
  d = upsertRecord(d, { ym: '2026-05', invested: 910_000, value: 1_050_000 })
  d = upsertRecord(d, { ym: '2026-08', invested: 920_000, value: 1_100_000 })
  d = reviseGoal(d, { startYm: '2026-08', targetYm: '2036-08', targetAmount: 5_500_000 })
  return d
}

describe('yen 入力', () => {
  it('数字だけを取り出す（カンマ・円・全角を含む）', () => {
    expect(digitsOnly('2,608,000円')).toBe('2608000')
    expect(digitsOnly('２６０８０００')).toBe('2608000')
    expect(digitsOnly('abc')).toBe('')
    expect(digitsOnly('00012')).toBe('12')
  })
  it('桁数を制限する', () => {
    expect(digitsOnly('9'.repeat(20))).toHaveLength(13)
  })
  it('parseYen は空なら null', () => {
    expect(parseYen('')).toBeNull()
    expect(parseYen('0')).toBe(0)
    expect(parseYen('1,234')).toBe(1234)
  })
  it('3桁ごとにカンマを入れる', () => {
    expect(formatYenInput('2608000')).toBe('2,608,000')
    expect(formatYenInput('999')).toBe('999')
    expect(formatYenInput('')).toBe('')
  })
  it('キャレット位置：n 個目の数字の直後', () => {
    expect(caretAfterDigits('2,608,000', 0)).toBe(0)
    expect(caretAfterDigits('2,608,000', 1)).toBe(1)
    expect(caretAfterDigits('2,608,000', 2)).toBe(3)
    expect(caretAfterDigits('2,608,000', 7)).toBe(9)
    expect(caretAfterDigits('2,608,000', 99)).toBe(9)
  })
})

describe('records', () => {
  const d = sample()

  it('previousRecord は ym より前の最新（月が飛んでいても）', () => {
    expect(previousRecord(d.records, '2026-08')?.ym).toBe('2026-05')
    expect(previousRecord(d.records, '2026-06')?.ym).toBe('2026-05')
    expect(previousRecord(d.records, '2026-03')).toBeNull()
    expect(previousRecord(d.records, '2030-01')?.ym).toBe('2026-08')
  })

  it('findRecord', () => {
    expect(findRecord(d.records, '2026-05')?.value).toBe(1_050_000)
    expect(findRecord(d.records, '2026-06')).toBeNull()
  })

  it('isSegmentStart：2区間目以降の開始月だけ', () => {
    expect(isSegmentStart(d, '2026-03')).toBe(false)
    expect(isSegmentStart(d, '2026-08')).toBe(true)
  })

  it('validateRecordInput', () => {
    expect(validateRecordInput(d, { ym: '2026-09', invested: null, value: 1 })).toMatchObject({ ok: false, issue: 'empty-invested' })
    expect(validateRecordInput(d, { ym: '2026-09', invested: 1, value: null })).toMatchObject({ ok: false, issue: 'empty-value' })
    expect(validateRecordInput(d, { ym: '2026-08', invested: 1, value: 0 })).toMatchObject({ ok: false, issue: 'segment-start-zero' })
    expect(validateRecordInput(d, { ym: '2026-09', invested: 0, value: 0 })).toMatchObject({ ok: true })
    const ok = validateRecordInput(d, { ym: '2026-09', invested: 5, value: 6 })
    expect(ok).toEqual({ ok: true, record: { ym: '2026-09', invested: 5, value: 6 } })
  })

  it('jumpWarning：30% を超えたら注意', () => {
    expect(jumpWarning(1_000_000, 1_300_000)).toBe(false)
    expect(jumpWarning(1_000_000, 1_300_001)).toBe(true)
    expect(jumpWarning(1_000_000, 100_000)).toBe(true)
    expect(jumpWarning(null, 1)).toBe(false)
    expect(jumpWarning(0, 1_000_000)).toBe(false)
    expect(jumpWarning(1, null)).toBe(false)
  })

  it('formatMonthOverMonth', () => {
    expect(formatMonthOverMonth(31_000)).toBe('+3.1万')
    expect(formatMonthOverMonth(-5_000)).toBe('−0.5万')
    expect(formatMonthOverMonth(100)).toBe('±0')
  })
})
