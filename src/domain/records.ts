/** 記録の入力チェックと、前月との比較（純粋関数）。 */
import { compareYm, type YearMonth } from './month'
import type { AppData, MonthlyRecord } from './schema'

/** 前月比がこの割合（%）を超えて変わったら、桁の打ち間違いを疑って注意を出す（保存は止めない）。 */
export const JUMP_THRESHOLD_PERCENT = 30

export function findRecord(records: readonly MonthlyRecord[], ym: YearMonth): MonthlyRecord | null {
  return records.find((r) => r.ym === ym) ?? null
}

/** ym より前で、最も新しい記録（前月に記録がなければ、それ以前の最新）。 */
export function previousRecord(records: readonly MonthlyRecord[], ym: YearMonth): MonthlyRecord | null {
  let prev: MonthlyRecord | null = null
  for (const r of records) {
    if (compareYm(r.ym, ym) < 0 && (prev === null || compareYm(r.ym, prev.ym) > 0)) prev = r
  }
  return prev
}

/** 目標の見直しの開始点（2区間目以降の開始月）か。その月の記録は削除できず、運用額は 0 にできない。 */
export function isSegmentStart(data: AppData, ym: YearMonth): boolean {
  return data.segments.some((s, i) => i >= 1 && s.startYm === ym)
}

export type RecordIssue = 'empty-invested' | 'empty-value' | 'segment-start-zero'

export const RECORD_ISSUE_MESSAGE: Record<RecordIssue, string> = {
  'empty-invested': '投資額を入力してください',
  'empty-value': '運用額を入力してください',
  'segment-start-zero': 'この月は目標の見直しの開始点のため、運用額を0円にはできません',
}

export type RecordCheck =
  | { ok: true; record: MonthlyRecord }
  | { ok: false; issue: RecordIssue; message: string }

export function validateRecordInput(
  data: AppData,
  input: { ym: YearMonth; invested: number | null; value: number | null },
): RecordCheck {
  const fail = (issue: RecordIssue): RecordCheck => ({ ok: false, issue, message: RECORD_ISSUE_MESSAGE[issue] })
  if (input.invested === null) return fail('empty-invested')
  if (input.value === null) return fail('empty-value')
  if (input.value <= 0 && isSegmentStart(data, input.ym)) return fail('segment-start-zero')
  return { ok: true, record: { ym: input.ym, invested: input.invested, value: input.value } }
}

/**
 * 前の値から JUMP_THRESHOLD_PERCENT を超えて変わったか。前の値が 0 以下・なし、入力が空なら false。
 * 割り算を使わず整数のかけ算で比べる（ちょうど 30% が浮動小数点の誤差で超過にならないように）。
 */
export function jumpWarning(prev: number | null, value: number | null): boolean {
  if (prev === null || value === null || prev <= 0) return false
  return Math.abs(value - prev) * 100 > prev * JUMP_THRESHOLD_PERCENT
}
