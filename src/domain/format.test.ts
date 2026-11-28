import { describe, expect, it } from 'vitest'
import { formatGap, formatMan, formatManInt, formatPercent, formatPlainYen, formatSignedYen, formatYen } from './format'

describe('formatMan', () => {
  it('円 → 万円（小数1桁）', () => {
    expect(formatMan(2_608_000)).toBe('260.8万')
    expect(formatMan(20_000_000)).toBe('2,000.0万')
  })
  it('符号', () => {
    expect(formatMan(123_000, { signed: true })).toBe('+12.3万')
    expect(formatMan(-123_000, { signed: true })).toBe('−12.3万')
    expect(formatMan(-123_000)).toBe('−12.3万')
  })
  it('0.0万は符号なし', () => {
    expect(formatMan(0, { signed: true })).toBe('0.0万')
    expect(formatMan(-400, { signed: true })).toBe('0.0万')
  })
})

describe('formatManInt / formatYen / formatPercent', () => {
  it('目標額は万円の整数', () => {
    expect(formatManInt(20_000_000)).toBe('2,000万円')
  })
  it('カンマ区切り', () => {
    expect(formatYen(2_608_000)).toBe('2,608,000')
  })
  it('パーセント', () => {
    expect(formatPercent(0.0523)).toBe('5.2%')
    expect(formatPercent(0.0523, { signed: true })).toBe('+5.2%')
    expect(formatPercent(-0.0523, { signed: true })).toBe('−5.2%')
    expect(formatPercent(0.0004, { signed: true })).toBe('0.0%')
  })
})

describe('formatGap', () => {
  it('目標より上：符号・バッジ・読み上げ', () => {
    const g = formatGap(123_000)
    expect(g).toMatchObject({ tone: 'ahead', number: '+12.3', unit: '万円', badge: '目標より上' })
    expect(g.spoken).toBe('プラス12.3万円、目標より上')
  })
  it('目標より下', () => {
    const g = formatGap(-123_000)
    expect(g).toMatchObject({ tone: 'behind', number: '−12.3', badge: '目標より下' })
    expect(g.spoken).toBe('マイナス12.3万円、目標より下')
  })
  it('1万円未満は円単位で表示（+0.0万円を避ける）', () => {
    expect(formatGap(3_200)).toMatchObject({ number: '+3,200', unit: '円' })
    expect(formatGap(-400)).toMatchObject({ number: '−400', unit: '円', tone: 'behind' })
  })
  it('ちょうど0は「目標どおり」で符号なし', () => {
    const g = formatGap(0)
    expect(g).toMatchObject({ tone: 'even', badge: '目標どおり', number: '0' })
    expect(g.spoken).toBe('差はありません、目標どおり')
  })
  it('小数の差額は円に丸めて判定する（-0.2円は目標どおり）', () => {
    expect(formatGap(-0.2).tone).toBe('even')
  })
  it('単位を固定できる（カウントアップ中の単位のちらつき防止）', () => {
    expect(formatSignedYen(3_000, '万円').unit).toBe('万円')
  })
})

describe('formatPlainYen', () => {
  it('符号なしの金額と読み上げ', () => {
    expect(formatPlainYen(2_608_000)).toEqual({ number: '260.8', unit: '万円', spoken: '260.8万円' })
  })
})
