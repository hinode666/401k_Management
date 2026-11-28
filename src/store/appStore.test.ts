import { describe, expect, it } from 'vitest'
import { createAppStore } from './appStore'
import { QUARANTINE_KEY, STORAGE_KEY, type KeyValueStorage } from './safeStorage'

function memoryStorage(initial: Record<string, string> = {}): KeyValueStorage & { map: Map<string, string> } {
  const map = new Map(Object.entries(initial))
  return {
    map,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
  }
}

const record = { ym: '2026-03', invested: 900_000, value: 1_000_000 }
const goal = { amount: 5_000_000, ym: '2036-03' }

describe('appStore', () => {
  it('初期状態はデータなし（オンボーディング前）', () => {
    const store = createAppStore(memoryStorage())
    expect(store.getState().data).toBeNull()
  })

  it('保存したデータを、別のストアインスタンス（再起動）で復元できる', () => {
    const ls = memoryStorage()
    const a = createAppStore(ls)
    a.getState().completeOnboarding(record, goal)
    a.getState().saveRecord({ ym: '2026-04', invested: 920_000, value: 1_030_000 })

    const b = createAppStore(ls)
    expect(b.getState().data).toEqual(a.getState().data)
    expect(b.getState().loadIssue).toBeNull()
  })

  it('壊れたデータは退避して空で起動し、理由を持つ', () => {
    const ls = memoryStorage({
      [STORAGE_KEY]: JSON.stringify({ state: { data: { version: 1, records: 'x' } }, version: 1 }),
    })
    const store = createAppStore(ls)
    expect(store.getState().data).toBeNull()
    expect(store.getState().loadIssue).toBe('corrupt')
    expect(ls.map.has(QUARANTINE_KEY)).toBe(true)
  })

  it('JSON として読めない保存データも退避する', () => {
    const ls = memoryStorage({ [STORAGE_KEY]: '{not json' })
    const store = createAppStore(ls)
    expect(store.getState().loadIssue).toBe('corrupt')
    expect(ls.map.get(QUARANTINE_KEY)).toBe('{not json')
  })

  it('新しすぎるバージョンは読み込まず、元の中身を退避する', () => {
    const raw = JSON.stringify({ state: { data: { version: 2 } }, version: 1 })
    const ls = memoryStorage({ [STORAGE_KEY]: raw })
    const store = createAppStore(ls)
    expect(store.getState().data).toBeNull()
    expect(store.getState().loadIssue).toBe('too-new')
    expect(ls.map.get(QUARANTINE_KEY)).toBe(raw)
  })

  it('loadIssue は保存されない', () => {
    const ls = memoryStorage({ [STORAGE_KEY]: '{not json' })
    const store = createAppStore(ls)
    store.getState().completeOnboarding(record, goal)
    const saved = JSON.parse(ls.map.get(STORAGE_KEY)!)
    expect(saved.state.loadIssue).toBeUndefined()
  })

  it('replaceAll と resetAll', () => {
    const store = createAppStore(memoryStorage())
    store.getState().completeOnboarding(record, goal)
    const data = store.getState().data!
    store.getState().resetAll()
    expect(store.getState().data).toBeNull()
    store.getState().replaceAll(data)
    expect(store.getState().data).toEqual(data)
  })

  it('markExported は最後に書き出した日時を保存する', () => {
    const ls = memoryStorage()
    const a = createAppStore(ls)
    a.getState().markExported(new Date('2026-11-27T10:00:00Z'))
    expect(createAppStore(ls).getState().lastExportedAt).toBe('2026-11-27T10:00:00.000Z')
  })
})
