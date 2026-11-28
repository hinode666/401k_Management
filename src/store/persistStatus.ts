import { create } from 'zustand'

/** navigator.storage.persist() の結果（null＝未確認・非対応）。設定画面に表示する。保存はしない。 */
export const usePersistStatus = create<{ persisted: boolean | null; set: (v: boolean | null) => void }>()(
  (set) => ({ persisted: null, set: (persisted) => set({ persisted }) }),
)
