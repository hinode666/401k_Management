import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import {
  createInitialData,
  removeRecord as removeRecordFrom,
  reviseGoal as reviseGoalIn,
  updateGoal as updateGoalIn,
  upsertRecord as upsertRecordIn,
} from '../domain/data'
import type { YearMonth } from '../domain/month'
import type { AppData, Goal, MonthlyRecord } from '../domain/schema'
import { createSafeStorage, STORAGE_KEY, type KeyValueStorage, type LoadIssue } from './safeStorage'

export interface AppState {
  /** null = まだオンボーディングが済んでいない */
  data: AppData | null
  /** 最後にバックアップを書き出した日時（ISO 8601） */
  lastExportedAt: string | null
  /** 起動時に保存データを読めなかった理由。UI で案内する。保存はしない。 */
  loadIssue: LoadIssue | null

  completeOnboarding(record: MonthlyRecord, goal: Goal): void
  saveRecord(record: MonthlyRecord): void
  deleteRecord(ym: YearMonth): void
  setGoal(goal: Goal): void
  reviseGoal(input: { startYm: YearMonth; targetYm: YearMonth; targetAmount: number }): void
  /** バックアップの読み込み：検証済みのデータで全体を置き換える。 */
  replaceAll(data: AppData): void
  markExported(at?: Date): void
  dismissLoadIssue(): void
  /** すべてのデータを削除する。 */
  resetAll(): void
}

/** テストでは任意のストレージを渡せるようにしてある。 */
export function createAppStore(storage: KeyValueStorage) {
  let issue: LoadIssue | null = null
  const safe = createSafeStorage(storage, (i) => {
    issue = i
  })

  return create<AppState>()(
    persist(
      (set) => ({
        data: null,
        lastExportedAt: null,
        loadIssue: null,

        completeOnboarding: (record, goal) => set({ data: createInitialData(record, goal) }),
        saveRecord: (record) =>
          set((s) => (s.data ? { data: upsertRecordIn(s.data, record) } : s)),
        deleteRecord: (ym) => set((s) => (s.data ? { data: removeRecordFrom(s.data, ym) } : s)),
        setGoal: (goal) => set((s) => (s.data ? { data: updateGoalIn(s.data, goal) } : s)),
        reviseGoal: (input) => set((s) => (s.data ? { data: reviseGoalIn(s.data, input) } : s)),
        replaceAll: (data) => set({ data }),
        markExported: (at = new Date()) => set({ lastExportedAt: at.toISOString() }),
        dismissLoadIssue: () => set({ loadIssue: null }),
        resetAll: () => set({ data: null, lastExportedAt: null, loadIssue: null }),
      }),
      {
        name: STORAGE_KEY,
        version: 1,
        storage: createJSONStorage(() => safe),
        partialize: (s) => ({ data: s.data, lastExportedAt: s.lastExportedAt }),
        merge: (persisted, current) => ({
          ...current,
          ...(persisted as Partial<AppState>),
          loadIssue: issue,
        }),
      },
    ),
  )
}

/** アプリ本体用。ブラウザの localStorage を使う（window がない環境では触らない）。 */
export const useAppStore = createAppStore(
  typeof window !== 'undefined'
    ? window.localStorage
    : { getItem: () => null, setItem: () => undefined, removeItem: () => undefined },
)
