/** バックアップ JSON の書き出し・読み込み（純粋な部分）。ブラウザ API を使う部分は backupIO.ts。 */
import { appDataSchema, CURRENT_VERSION, type AppData } from '../domain/schema'

export function serializeBackup(data: AppData): string {
  return JSON.stringify(data, null, 2)
}

/** dc-backup-YYYY-MM-DD.json（端末のローカル日付） */
export function backupFileName(now: Date = new Date()): string {
  const y = String(now.getFullYear()).padStart(4, '0')
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `dc-backup-${y}-${m}-${d}.json`
}

export type BackupFailure = 'not-json' | 'not-backup' | 'too-new' | 'invalid'

export type ParseResult =
  | { ok: true; data: AppData }
  | { ok: false; reason: BackupFailure; message: string }

const MESSAGES: Record<BackupFailure, string> = {
  'not-json': 'JSON の形式ではありません。バックアップのファイルを選んでください。',
  'not-backup': 'このアプリのバックアップではありません（形式が違います）。',
  'too-new': 'このバックアップは新しいバージョンで作られています。アプリを更新してから読み込んでください。',
  invalid: 'バックアップの内容が壊れているか、整合していません。',
}

function fail(reason: BackupFailure, detail?: string): ParseResult {
  return { ok: false, reason, message: detail ? `${MESSAGES[reason]}（${detail}）` : MESSAGES[reason] }
}

/** 読み込んだ文字列を検証する。失敗しても今のデータには一切触らない。 */
export function parseBackup(text: string): ParseResult {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return fail('not-json')
  }
  if (typeof raw !== 'object' || raw === null || !('version' in raw) || !('records' in raw)) {
    return fail('not-backup')
  }
  const version = (raw as { version: unknown }).version
  if (typeof version === 'number' && version > CURRENT_VERSION) return fail('too-new')

  const result = appDataSchema.safeParse(raw)
  if (!result.success) {
    const first = result.error.issues[0]
    return fail('invalid', first ? first.message : undefined)
  }
  return { ok: true, data: result.data }
}

/** 読み込み前の確認用：「記録24件・目標2,000万円で、今のデータを置き換えます」の材料。 */
export function summarizeBackup(data: AppData): { recordCount: number; goalAmount: number; goalYm: string } {
  return { recordCount: data.records.length, goalAmount: data.goal.amount, goalYm: data.goal.ym }
}
