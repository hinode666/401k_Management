import { useEffect, useState } from 'react'

/**
 * 画面の下から、ソフトウェアキーボードが覆っている高さ（px）。
 * iPhone の Safari は、キーボードが出てもレイアウトの高さを縮めないので、
 * 実際に見えている範囲（visualViewport）との差で求める。
 */
export function useKeyboardInset(active: boolean): number {
  const [inset, setInset] = useState(0)

  useEffect(() => {
    const vv = window.visualViewport
    if (!active || !vv) return
    const update = () => {
      setInset(Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)))
    }
    update()
    vv.addEventListener('resize', update)
    vv.addEventListener('scroll', update)
    return () => {
      vv.removeEventListener('resize', update)
      vv.removeEventListener('scroll', update)
      setInset(0)
    }
  }, [active])

  return inset
}
