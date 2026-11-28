/** 起動時に呼ぶ：ブラウザに「データを消さないで」と要求する。結果は設定画面で表示する。 */
export async function requestPersistence(): Promise<boolean | null> {
  if (typeof navigator === 'undefined' || !navigator.storage?.persist) return null
  try {
    if (navigator.storage.persisted && (await navigator.storage.persisted())) return true
    return await navigator.storage.persist()
  } catch {
    return null
  }
}
