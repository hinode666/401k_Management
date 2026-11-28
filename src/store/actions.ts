/** 画面から使う操作。ストアの更新と、完了のトーストをまとめる。 */
import { RecordInUseError } from '../domain/data'
import { formatMonthShort, type YearMonth } from '../domain/month'
import type { MonthlyRecord } from '../domain/schema'
import { useAppStore } from './appStore'
import { showToast } from './toastStore'

/** 記録を保存する（同じ月があれば置き換える）。成功したら true。 */
export function commitRecord(record: MonthlyRecord): boolean {
  try {
    useAppStore.getState().saveRecord(record)
    showToast('記録しました')
    return true
  } catch {
    showToast('保存できませんでした。入力を確認してください')
    return false
  }
}

/** 記録を削除する。目標の見直しの開始点の月は削除できない。成功したら true。 */
export function removeRecordWithToast(ym: YearMonth): boolean {
  try {
    useAppStore.getState().deleteRecord(ym)
    showToast(`${formatMonthShort(ym)}の記録を削除しました`)
    return true
  } catch (e) {
    showToast(
      e instanceof RecordInUseError
        ? '目標の見直しの開始点の月は削除できません'
        : '削除できませんでした',
    )
    return false
  }
}
