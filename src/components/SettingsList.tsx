import type { ReactNode } from 'react'

/** iOS の設定アプリ風の、グループ分けされたリスト。 */
export function Group({ title, footer, children }: { title?: string; footer?: ReactNode; children: ReactNode }) {
  return (
    <section>
      {title && <h2 className="mb-1.5 px-4 text-label font-medium text-sub">{title}</h2>}
      <ul className="overflow-hidden rounded-card bg-surface shadow-card">{children}</ul>
      {footer && <p className="mt-1.5 px-4 text-caption leading-relaxed text-sub">{footer}</p>}
    </section>
  )
}

interface RowProps {
  label: string
  /** 右側に出す値（現在の設定など） */
  value?: ReactNode
  onClick?: () => void
  /** 「>」を出す（次の画面へ進む行） */
  chevron?: boolean
  /** 削除など（赤い文字） */
  destructive?: boolean
  disabled?: boolean
  /** 値が長いとき、ラベルの下に値を出す（「目標額・目標時期」など） */
  stacked?: boolean
}

function Chevron() {
  return (
    <svg width="8" height="14" viewBox="0 0 8 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0 text-sub opacity-60">
      <path d="m1 1 6 6-6 6" />
    </svg>
  )
}

export function Row({ label, value, onClick, chevron, destructive, disabled, stacked }: RowProps) {
  const content = stacked ? (
    <>
      <span className="flex min-w-0 flex-col">
        <span className={`text-body ${destructive ? 'text-delete' : ''}`}>{label}</span>
        {value !== undefined && <span className="text-label text-sub">{value}</span>}
      </span>
      {chevron && <Chevron />}
    </>
  ) : (
    <>
      <span className={`text-body ${destructive ? 'text-delete' : ''}`}>{label}</span>
      <span className="ml-auto flex min-w-0 items-center gap-1.5 text-body text-sub">
        {/* 文字が大きいときは、値を省略せず、ラベルの下へ折り返す */}
        {value !== undefined && <span className="min-w-0 text-right">{value}</span>}
        {chevron && <Chevron />}
      </span>
    </>
  )
  const base = 'flex min-h-11 w-full flex-wrap items-center justify-between gap-x-3 gap-y-0.5 px-4 py-2.5 text-left'
  return (
    <li className="border-t border-line first:border-t-0">
      {onClick ? (
        <button type="button" onClick={onClick} disabled={disabled} className={`${base} disabled:opacity-50`}>
          {content}
        </button>
      ) : (
        <div className={base}>{content}</div>
      )}
    </li>
  )
}
