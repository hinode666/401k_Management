/** ホーム画面から起動した（standalone）かどうか。開発中は ?standalone=1 / 0 で上書きできる。 */
export function isStandalone(): boolean {
  if (import.meta.env.DEV) {
    const o = new URLSearchParams(window.location.search).get('standalone')
    if (o === '1') return true
    if (o === '0') return false
  }
  const nav = navigator as Navigator & { standalone?: boolean }
  return nav.standalone === true || window.matchMedia('(display-mode: standalone)').matches
}
