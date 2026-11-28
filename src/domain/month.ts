/** 年月（"YYYY-MM"）の演算。React に依存しない純粋関数のみ。 */

export type YearMonth = string

const YM_PATTERN = /^(\d{4})-(0[1-9]|1[0-2])$/

export const MIN_YEAR = 1900
export const MAX_YEAR = 2200

export function isYearMonth(value: unknown): value is YearMonth {
  if (typeof value !== 'string') return false
  const m = YM_PATTERN.exec(value)
  if (!m) return false
  const year = Number(m[1])
  return year >= MIN_YEAR && year <= MAX_YEAR
}

function parts(ym: YearMonth): { year: number; month: number } {
  if (!isYearMonth(ym)) throw new Error(`不正な年月です: ${String(ym)}`)
  const m = YM_PATTERN.exec(ym)!
  return { year: Number(m[1]), month: Number(m[2]) }
}

/** 年月を通し番号（年×12＋月−1）にする。差の計算が年またぎでも単純な引き算になる。 */
function toIndex(ym: YearMonth): number {
  const { year, month } = parts(ym)
  return year * 12 + (month - 1)
}

function fromIndex(index: number): YearMonth {
  if (!Number.isInteger(index)) throw new Error('月数は整数で指定してください')
  const year = Math.floor(index / 12)
  const month = (index % 12) + 1
  if (year < MIN_YEAR || year > MAX_YEAR) throw new Error(`対応範囲外の年です: ${year}`)
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}`
}

/** a から b までの月数（b が後なら正）。 */
export function diffMonths(a: YearMonth, b: YearMonth): number {
  return toIndex(b) - toIndex(a)
}

export function addMonths(ym: YearMonth, n: number): YearMonth {
  return fromIndex(toIndex(ym) + n)
}

/** 昇順ソート用の比較関数。 */
export function compareYm(a: YearMonth, b: YearMonth): number {
  return toIndex(a) - toIndex(b)
}

export function currentYm(now: Date = new Date()): YearMonth {
  return fromIndex(now.getFullYear() * 12 + now.getMonth())
}

export function yearOf(ym: YearMonth): number {
  return parts(ym).year
}

export function monthOf(ym: YearMonth): number {
  return parts(ym).month
}

/** 「2026年11月」 */
export function formatYmLong(ym: YearMonth): string {
  const { year, month } = parts(ym)
  return `${year}年${month}月`
}

/** 「11月」 */
export function formatMonthShort(ym: YearMonth): string {
  return `${parts(ym).month}月`
}
