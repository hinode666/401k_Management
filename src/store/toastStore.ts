import { create } from 'zustand'

export interface ToastItem {
  id: number
  message: string
  /** 指定すると、トーストにボタンを出す（例：「更新」） */
  actionLabel?: string
  onAction?: () => void
  /** true なら自動で消さない（アプリ更新の案内など） */
  persistent?: boolean
}

interface ToastState {
  toast: ToastItem | null
  show(message: string, opts?: Omit<ToastItem, 'id' | 'message'>): void
  dismiss(): void
}

let nextId = 1

/** 画面に出すトースト（同時に 1 つ）。保存はしない。 */
export const useToastStore = create<ToastState>()((set) => ({
  toast: null,
  show: (message, opts = {}) => set({ toast: { id: nextId++, message, ...opts } }),
  dismiss: () => set({ toast: null }),
}))

export function showToast(message: string, opts?: Omit<ToastItem, 'id' | 'message'>): void {
  useToastStore.getState().show(message, opts)
}
