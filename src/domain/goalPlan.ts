/** 目標の設定・見直しのプレビュー用（純粋関数）。入力途中でも安全に呼べるよう、例外は投げずに結果で返す。 */
import { annualRate, isHighRate, monthlyRate, validateSegment, type SegmentIssue } from './curve'
import { reviseGoal, updateGoal } from './data'
import { addMonths, compareYm, diffMonths, type YearMonth } from './month'
import type { AppData, MonthlyRecord } from './schema'

export type RatePreview =
  | { ok: true; rate: number; high: boolean; months: number }
  | { ok: false; issue: SegmentIssue | 'empty' }

/** 開始点と目標から、必要成長率（掛金込み・年率）を計算する。入力が足りない・不正なら理由を返す。 */
export function previewRate(input: {
  startYm: YearMonth
  startValue: number
  targetYm: YearMonth | null
  targetAmount: number | null
}): RatePreview {
  if (input.targetYm === null || input.targetAmount === null) return { ok: false, issue: 'empty' }
  const issues = validateSegment({
    startYm: input.startYm,
    startValue: input.startValue,
    targetYm: input.targetYm,
    targetAmount: input.targetAmount,
  })
  if (issues.length > 0) return { ok: false, issue: issues[0]! }
  const months = diffMonths(input.startYm, input.targetYm)
  const rate = annualRate(monthlyRate(input.startValue, input.targetAmount, months))
  return { ok: true, rate, high: isHighRate(rate), months }
}

export const ISSUE_MESSAGE: Record<SegmentIssue | 'empty', string> = {
  empty: '',
  'start-value': '開始額が0円のため、成長率を計算できません',
  'target-order': '目標時期は、開始月より後にしてください',
  'target-amount': '目標額は0円より大きくしてください',
}

/** 目標の見直しで、新しい開始月に選べる記録（最後の区間の開始月より後）。新しい月が先。 */
export function reviewCandidates(data: AppData): MonthlyRecord[] {
  const lastStart = data.segments[data.segments.length - 1]!.startYm
  return data.records.filter((r) => compareYm(r.ym, lastStart) > 0).sort((a, b) => compareYm(b.ym, a.ym))
}

/** 目標額・時期だけを変えた場合のデータ（最後の区間を更新）。不正なら null。 */
export function previewGoalChange(data: AppData, goal: { amount: number; ym: YearMonth }): AppData | null {
  try {
    return updateGoal(data, goal)
  } catch {
    return null
  }
}

/** 目標を見直した場合のデータ（区間を追加）。不正なら null。 */
export function previewRevision(
  data: AppData,
  input: { startYm: YearMonth; targetYm: YearMonth; targetAmount: number },
): AppData | null {
  try {
    return reviseGoal(data, input)
  } catch {
    return null
  }
}

/** 目標時期の最小値（開始月の翌月） */
export function minTargetYm(startYm: YearMonth): YearMonth {
  return addMonths(startYm, 1)
}
