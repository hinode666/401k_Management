import { describe, expect, it } from 'vitest'
import { addMonths, compareYm, currentYm, diffMonths, formatYmLong, isYearMonth } from './month'

describe('month', () => {
  it('同じ年の差', () => {
    expect(diffMonths('2026-01', '2026-11')).toBe(10)
  })

  it('年をまたぐ差（12月→1月）', () => {
    expect(diffMonths('2026-12', '2027-01')).toBe(1)
    expect(diffMonths('2026-11', '2027-02')).toBe(3)
  })

  it('後ろから前への差は負', () => {
    expect(diffMonths('2027-01', '2026-12')).toBe(-1)
  })

  it('addMonths は年をまたいで加減算できる', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01')
    expect(addMonths('2027-01', -1)).toBe('2026-12')
    expect(addMonths('2026-03', 24)).toBe('2028-03')
    expect(addMonths('2026-03', -15)).toBe('2024-12')
  })

  it('compareYm は昇順に並べられる', () => {
    const sorted = ['2027-01', '2026-12', '2026-02'].sort(compareYm)
    expect(sorted).toEqual(['2026-02', '2026-12', '2027-01'])
  })

  it('isYearMonth は形式を検査する', () => {
    expect(isYearMonth('2026-11')).toBe(true)
    expect(isYearMonth('2026-13')).toBe(false)
    expect(isYearMonth('2026-1')).toBe(false)
    expect(isYearMonth(202611)).toBe(false)
  })

  it('currentYm と formatYmLong', () => {
    expect(currentYm(new Date(2026, 10, 27))).toBe('2026-11')
    expect(formatYmLong('2026-11')).toBe('2026年11月')
  })

  it('不正な年月は例外', () => {
    expect(() => diffMonths('2026-00', '2026-02')).toThrow()
  })
})
