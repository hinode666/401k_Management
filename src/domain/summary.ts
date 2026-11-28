/** メイン画面に出す数値をまとめる（純粋関数）。 */
import { annualRate, isHighRate, isPastGoal, monthlyRate, segmentFor, targetForMonth } from './curve'
import { compareYm, currentYm, diffMonths, type YearMonth } from './month'
import type { AppData, Goal, MonthlyRecord } from './schema'

export interface Summary {
  /** 表示の基準にする月（記録がある最新の月） */
  ym: YearMonth
  record: MonthlyRecord
  /** その月が今月か。false なら「10月時点」のように月を明記する */
  isCurrentMonth: boolean
  /** 今月分が未入力か（最新の記録が今月より前） */
  missingCurrent: boolean
  /** 今月の目標額。最初の区間より前の月は null */
  target: number | null
  gap: number | null
  pnl: number
  /** 損益率。投資額が 0 のときは null */
  pnlRate: number | null
  /** 最終目標に対する運用額の割合（0〜、1 を超えることもある） */
  progress: number
  /** 必要成長率（掛金込み・年率）。いま使っている区間のもの */
  requiredRate: number
  highRate: boolean
  pastGoal: boolean
  goal: Goal
}

export function latestRecord(data: AppData): MonthlyRecord | null {
  let latest: MonthlyRecord | null = null
  for (const r of data.records) {
    if (latest === null || compareYm(r.ym, latest.ym) > 0) latest = r
  }
  return latest
}

export function summarize(data: AppData, today: Date = new Date()): Summary | null {
  const record = latestRecord(data)
  if (!record) return null
  const nowYm = currentYm(today)
  const target = targetForMonth(data.segments, record.ym)
  const seg = segmentFor(data.segments, record.ym) ?? data.segments[0]!
  const pnl = record.value - record.invested
  const requiredRate = annualRate(
    monthlyRate(seg.startValue, seg.targetAmount, diffMonths(seg.startYm, seg.targetYm)),
  )
  return {
    ym: record.ym,
    record,
    isCurrentMonth: record.ym === nowYm,
    missingCurrent: compareYm(record.ym, nowYm) < 0,
    target,
    gap: target === null ? null : record.value - target,
    pnl,
    pnlRate: record.invested > 0 ? pnl / record.invested : null,
    progress: record.value / data.goal.amount,
    requiredRate,
    highRate: isHighRate(requiredRate),
    pastGoal: isPastGoal(data.segments, nowYm),
    goal: data.goal,
  }
}

export const BACKUP_REMINDER_DAYS = 90

/**
 * バックアップの促進バナーを出すか（指示書への追加）。
 * 書き出した日から 90 日超。まだ一度も書き出していなければ、最初の記録から 3か月以上たったとき。
 */
export function backupReminderDue(
  data: AppData,
  lastExportedAt: string | null,
  today: Date = new Date(),
): boolean {
  if (data.records.length === 0) return false
  if (lastExportedAt) {
    const last = new Date(lastExportedAt).getTime()
    if (Number.isNaN(last)) return true
    return (today.getTime() - last) / 86_400_000 > BACKUP_REMINDER_DAYS
  }
  const first = data.records.reduce((a, r) => (compareYm(r.ym, a) < 0 ? r.ym : a), data.records[0]!.ym)
  return diffMonths(first, currentYm(today)) >= 3
}
