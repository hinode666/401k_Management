/** バックアップの書き出し・読み込みの操作（画面から使う）。 */
import { exportBackup, readBackupFile } from './backupIO'
import { parseBackup, type ParseResult } from './backup'
import { useAppStore } from './appStore'
import { showToast } from './toastStore'

/**
 * バックアップを書き出す。ユーザー操作（タップ）の直後に呼ぶこと。
 * 共有シートを閉じただけのときは何もしない。
 */
export async function exportNow(): Promise<void> {
  const data = useAppStore.getState().data
  if (!data) return
  try {
    const outcome = await exportBackup(data)
    if (outcome === 'cancelled') return
    useAppStore.getState().markExported()
    showToast(outcome === 'shared' ? 'バックアップを書き出しました' : 'バックアップをダウンロードしました')
  } catch {
    showToast('書き出せませんでした')
  }
}

/** 選んだファイルを検証する。失敗しても今のデータには触らない。 */
export async function checkBackupFile(file: File): Promise<ParseResult> {
  try {
    return parseBackup(await readBackupFile(file))
  } catch {
    return { ok: false, reason: 'not-json', message: 'ファイルを読み込めませんでした。' }
  }
}
