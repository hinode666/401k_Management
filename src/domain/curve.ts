import { compareYm, diffMonths, type YearMonth } from './month'
import type { Goal, Segment } from './schema'

/** 年率がこの値を超えたら「かなり高い目標です」と注意する（暫定値）。 */
export const HIGH_RATE_THRESHOLD = 0.15

/** 月次成長率 r = (T / S)^(1/n) − 1 */
export function monthlyRate(startValue: number, targetAmount: number, months: number): number {
  if (!(startValue > 0) || !(targetAmount > 0) || !(months > 0)) {
    throw new Error('開始額・目標額・月数はすべて0より大きい必要があります')
  }
  return Math.pow(targetAmount / startValue, 1 / months) - 1
}

/** 表示用の年率 = (1 + r)^12 − 1 */
export function annualRate(monthly: number): number {
  return Math.pow(1 + monthly, 12) - 1
}

/** 区間の年率（必要成長率・掛金込み） */
export function segmentAnnualRate(segment: Segment): number {
  const n = diffMonths(segment.startYm, segment.targetYm)
  return annualRate(monthlyRate(segment.startValue, segment.targetAmount, n))
}

export function isHighRate(rate: number): boolean {
  return rate > HIGH_RATE_THRESHOLD
}

/** 区間の式で、startYm から ym までの目標額を計算する（区間の範囲外でも式をそのまま延長する）。 */
export function targetInSegment(segment: Segment, ym: YearMonth): number {
  const n = diffMonths(segment.startYm, segment.targetYm)
  const m = diffMonths(segment.startYm, ym)
  // 目標月ちょうどは浮動小数点の誤差で符号が反転しないよう、目標額をそのまま返す
  if (m === n) return segment.targetAmount
  const r = monthlyRate(segment.startValue, segment.targetAmount, n)
  return segment.startValue * Math.pow(1 + r, m)
}

/**
 * ym 時点で使う区間：startYm が ym 以前の区間のうち、最も新しいもの。
 * 最初の区間より前の月は null。segments は startYm の昇順であること。
 */
export function segmentFor(segments: readonly Segment[], ym: YearMonth): Segment | null {
  let found: Segment | null = null
  for (const s of segments) {
    if (compareYm(s.startYm, ym) <= 0) found = s
    else break
  }
  return found
}

/** その月の目標額。最初の区間より前の月は null。 */
export function targetForMonth(segments: readonly Segment[], ym: YearMonth): number | null {
  const seg = segmentFor(segments, ym)
  return seg ? targetInSegment(seg, ym) : null
}

/** 差額 = 運用額 − 目標額。目標額がない月は null。 */
export function gapForMonth(
  segments: readonly Segment[],
  ym: YearMonth,
  value: number,
): number | null {
  const target = targetForMonth(segments, ym)
  return target === null ? null : value - target
}

/** 最後の区間の目標時期を過ぎているか。 */
export function isPastGoal(segments: readonly Segment[], ym: YearMonth): boolean {
  const last = segments[segments.length - 1]
  return last !== undefined && diffMonths(last.targetYm, ym) > 0
}

export type SegmentIssue = 'start-value' | 'target-order' | 'target-amount'

/** 区間の入力チェック。問題がなければ空配列。 */
export function validateSegment(input: {
  startYm: YearMonth
  startValue: number
  targetYm: YearMonth
  targetAmount: number
}): SegmentIssue[] {
  const issues: SegmentIssue[] = []
  if (!Number.isFinite(input.startValue) || input.startValue <= 0) issues.push('start-value')
  if (diffMonths(input.startYm, input.targetYm) <= 0) issues.push('target-order')
  if (!Number.isFinite(input.targetAmount) || input.targetAmount <= 0) issues.push('target-amount')
  return issues
}

/**
 * 区間を追加する（開始点の置き直し）。既存の区間は変更しない（過去を固定する原則）。
 * 最後の区間の開始月より後の月でなければ追加できない（同じ月の置き換えも不可）。
 * 不正な入力は Error を投げる。
 */
export function addSegment(segments: readonly Segment[], next: Segment): Segment[] {
  const issues = validateSegment(next)
  if (issues.length > 0) throw new Error(`区間が不正です: ${issues.join(', ')}`)
  const last = segments[segments.length - 1]
  if (last && compareYm(next.startYm, last.startYm) <= 0) {
    throw new Error('新しい区間の開始月は、最後の区間の開始月より後にしてください')
  }
  return [...segments, next]
}

/** goal は常に最後の区間の目標と一致させる。区間が空なら例外。 */
export function goalFromSegments(segments: readonly Segment[]): Goal {
  const last = segments[segments.length - 1]
  if (!last) throw new Error('区間がありません')
  return { amount: last.targetAmount, ym: last.targetYm }
}
