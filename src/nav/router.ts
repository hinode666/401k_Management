/**
 * 画面遷移（設定とその配下）。メイン画面の上に画面を重ねていくので、「重なっている画面の並び」だけを持つ。
 * 並びはブラウザの履歴（History API）に入れる。こうすると、iOS の左端スワイプ・戻るジェスチャと
 * 自前の「戻る」ボタンが同じ動きになり、二重に戻ることがない。URL は変えない。
 */
import { useSyncExternalStore } from 'react'

export type Route = 'settings' | 'goal-edit' | 'goal-review' | 'review-history'

interface NavState {
  stack: Route[]
}

const EMPTY: Route[] = []
let cachedState: unknown = undefined
let cachedStack: Route[] = EMPTY
const listeners = new Set<() => void>()

function readStack(): Route[] {
  const state = typeof history === 'undefined' ? null : (history.state as NavState | null)
  if (state === cachedState) return cachedStack
  cachedState = state
  cachedStack = state && Array.isArray(state.stack) ? state.stack : EMPTY
  return cachedStack
}

function notify(): void {
  listeners.forEach((l) => l())
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  window.addEventListener('popstate', listener)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('popstate', listener)
  }
}

/** いま重なっている画面の並び（空ならメイン画面だけ）。 */
export function useRouteStack(): Route[] {
  return useSyncExternalStore(subscribe, readStack, () => EMPTY)
}

export function pushRoute(route: Route): void {
  const stack = [...readStack(), route]
  history.pushState({ stack } satisfies NavState, '')
  notify()
}

/** 1つ戻る。ブラウザの戻ると同じ。 */
export function goBack(): void {
  if (readStack().length > 0) history.back()
}

/** 重なっている画面をすべて閉じる（データ削除のあとなど）。履歴は書き換える。 */
export function resetRoutes(): void {
  history.replaceState({ stack: [] } satisfies NavState, '')
  notify()
}
