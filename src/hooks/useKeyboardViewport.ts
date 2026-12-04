import { useEffect, useState } from 'react'

export interface KeyboardViewport {
  /** 実際に見えている範囲の上端（レイアウトの上端からの px）。iPhone は入力欄を選ぶと、ここをずらす */
  top: number
  /** 実際に見えている範囲の高さ（px） */
  height: number
}

/** これ以上、見えている高さが減ったら、キーボードが出ていると判断する */
const KEYBOARD_MIN_HEIGHT = 150

/**
 * ソフトウェアキーボードが出ている間だけ、実際に見えている範囲（visualViewport）を返す。
 * 出ていないときは null。
 */
export function useKeyboardViewport(active: boolean): KeyboardViewport | null {
  const [viewport, setViewport] = useState<KeyboardViewport | null>(null)

  useEffect(() => {
    const vv = window.visualViewport
    if (!active || !vv) return
    // キーボードがないときの高さ（端末の向きを変えると増えることがあるので、最大値を覚える）
    let full = Math.max(window.innerHeight, vv.height)
    const update = () => {
      full = Math.max(full, window.innerHeight, vv.height)
      const open = full - vv.height > KEYBOARD_MIN_HEIGHT
      setViewport(open ? { top: Math.round(vv.offsetTop), height: Math.round(vv.height) } : null)
    }
    update()
    vv.addEventListener('resize', update)
    vv.addEventListener('scroll', update)
    return () => {
      vv.removeEventListener('resize', update)
      vv.removeEventListener('scroll', update)
      setViewport(null)
    }
  }, [active])

  return viewport
}
