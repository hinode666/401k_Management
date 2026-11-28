import type { ReactNode } from 'react'

interface BannerProps {
  children: ReactNode
  actionLabel?: string
  onAction?: () => void
  tone?: 'accent' | 'neutral'
}

/** 未入力の案内・バックアップの案内・ホーム画面に追加の案内に使う。 */
export function Banner({ children, actionLabel, onAction, tone = 'accent' }: BannerProps) {
  const bg = tone === 'accent' ? 'bg-[color-mix(in_srgb,var(--accent)_12%,var(--surface))]' : 'bg-surface'
  return (
    <div
      role="status"
      className={`flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-card px-4 py-3 text-label font-medium ${bg}`}
    >
      <span className="min-w-0 flex-1 basis-40 text-text">{children}</span>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="min-h-11 shrink-0 rounded-control bg-accent px-4 font-semibold text-on-accent"
        >
          {actionLabel}
        </button>
      )}
    </div>
  )
}
