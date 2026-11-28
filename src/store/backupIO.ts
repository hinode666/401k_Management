/** バックアップのブラウザ側の入出力。Web Share API が使えなければダウンロードで代用する。 */
import type { AppData } from '../domain/schema'
import { backupFileName, serializeBackup } from './backup'

export type ExportOutcome = 'shared' | 'downloaded' | 'cancelled'

function download(file: File): void {
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = file.name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

/**
 * 書き出す。iOS ではユーザー操作の直後に同期で navigator.share を呼ぶ必要があるため、
 * この関数の先頭から share 呼び出しまでの間に await を挟まない。
 */
export async function exportBackup(data: AppData, now: Date = new Date()): Promise<ExportOutcome> {
  const file = new File([serializeBackup(data)], backupFileName(now), { type: 'application/json' })
  if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: file.name })
      return 'shared'
    } catch (e) {
      // ユーザーが共有シートを閉じただけ。エラーではない。
      if (e instanceof DOMException && e.name === 'AbortError') return 'cancelled'
      // 共有が使えなかった場合はダウンロードに切り替える
    }
  }
  download(file)
  return 'downloaded'
}

/** 選んだファイルの中身を文字列で読む。 */
export function readBackupFile(file: File): Promise<string> {
  return file.text()
}
