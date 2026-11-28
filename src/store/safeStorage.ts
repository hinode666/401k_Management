/**
 * localStorage のラッパー。読み込み時に中身を検証し、壊れている／新しすぎるデータは
 * 上書きされないよう別キーに退避してから「空」として扱う。
 */
import { appDataSchema, CURRENT_VERSION } from '../domain/schema'

export const STORAGE_KEY = 'dc-pension-app/v1'
export const QUARANTINE_KEY = `${STORAGE_KEY}.quarantine`

export type LoadIssue = 'corrupt' | 'too-new'

export interface KeyValueStorage {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

export function createSafeStorage(ls: KeyValueStorage, onIssue: (issue: LoadIssue) => void) {
  return {
    getItem(name: string): string | null {
      const raw = ls.getItem(name)
      if (raw === null) return null
      let issue: LoadIssue | null = null
      try {
        const parsed = JSON.parse(raw) as { state?: { data?: unknown } }
        const data = parsed?.state?.data
        if (data !== null && data !== undefined) {
          const version = (data as { version?: unknown }).version
          if (typeof version === 'number' && version > CURRENT_VERSION) issue = 'too-new'
          else if (!appDataSchema.safeParse(data).success) issue = 'corrupt'
        }
      } catch {
        issue = 'corrupt'
      }
      if (issue) {
        ls.setItem(QUARANTINE_KEY, raw)
        ls.removeItem(name)
        onIssue(issue)
        return null
      }
      return raw
    },
    setItem(name: string, value: string): void {
      ls.setItem(name, value)
    },
    removeItem(name: string): void {
      ls.removeItem(name)
    },
  }
}
