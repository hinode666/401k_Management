import { useEffect, useRef, useState, type RefObject } from 'react'

/** 要素の幅（px）を追いかける。グラフの SVG を、実際の幅で描くために使う。 */
export function useElementWidth<T extends HTMLElement>(initial = 340): [RefObject<T | null>, number] {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(initial)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(([entry]) => {
      if (entry) setWidth(Math.max(200, Math.round(entry.contentRect.width)))
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return [ref, width]
}
