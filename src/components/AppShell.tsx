import { useEffect, useRef, useState, type ReactNode } from 'react'
import { GearIcon } from './icons'

interface AppShellProps {
  title: string
  onSettings?: () => void
  children: ReactNode
}

/**
 * セーフエリアの確保と、iOS 風の大きなタイトル。
 * スクロールで大タイトルがナビバーに隠れたら、ナビバーに小さなタイトルを出して区切り線を付ける。
 */
export function AppShell({ title, onSettings, children }: AppShellProps) {
  const navRef = useRef<HTMLElement>(null)
  const sentinelRef = useRef<HTMLDivElement>(null)
  const [collapsed, setCollapsed] = useState(false)

  useEffect(() => {
    const nav = navRef.current
    const sentinel = sentinelRef.current
    if (!nav || !sentinel || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(
      ([entry]) => setCollapsed(entry ? !entry.isIntersecting : false),
      { rootMargin: `-${nav.offsetHeight}px 0px 0px 0px` },
    )
    io.observe(sentinel)
    return () => io.disconnect()
  }, [])

  return (
    <div className="mx-auto min-h-dvh max-w-[480px]">
      <header
        ref={navRef}
        className={`sticky top-0 z-20 flex min-h-11 items-center justify-between border-b px-[max(16px,var(--safe-left))] pr-[max(8px,var(--safe-right))] pt-[var(--safe-top)] backdrop-blur-xl transition-colors duration-200 ${
          collapsed ? 'border-line bg-bg/80' : 'border-transparent bg-transparent'
        }`}
      >
        <span
          aria-hidden={!collapsed}
          className={`text-body font-semibold transition-opacity duration-200 ${collapsed ? 'opacity-100' : 'opacity-0'}`}
        >
          {title}
        </span>
        {onSettings && (
          <button
            type="button"
            aria-label="設定"
            onClick={onSettings}
            className="flex min-h-11 min-w-11 items-center justify-center text-accent"
          >
            <GearIcon />
          </button>
        )}
      </header>

      <main className="px-[max(16px,var(--safe-left))] pr-[max(16px,var(--safe-right))] pb-[calc(var(--safe-bottom)+96px)]">
        <h1 className="-mt-1 pb-2 text-[length:min(2.125rem,9vw)] font-bold leading-tight">{title}</h1>
        <div ref={sentinelRef} aria-hidden className="h-px" />
        <div className="flex flex-col gap-3">{children}</div>
      </main>
    </div>
  )
}
