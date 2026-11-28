import { motion } from 'motion/react'
import type { ReactNode } from 'react'
import { goBack } from '../nav/router'

interface SubScreenProps {
  title: string
  /** 戻るボタンの文字（前の画面の名前） */
  backLabel: string
  children: ReactNode
}

/**
 * メイン画面の上に重なる画面。右からスライドして入り、戻ると右へ出ていく。
 * 戻るのは履歴の「戻る」と同じ（iOS の左端スワイプ・戻るボタンのどちらも同じ動き）。
 */
export function SubScreen({ title, backLabel, children }: SubScreenProps) {
  return (
    <motion.div
      role="region"
      aria-label={title}
      initial={{ x: '100%' }}
      animate={{ x: 0 }}
      exit={{ x: '100%' }}
      transition={{ type: 'spring', stiffness: 420, damping: 42 }}
      className="fixed inset-0 z-[35] overflow-y-auto bg-bg"
      style={{ overscrollBehavior: 'contain' }}
    >
      <div className="mx-auto min-h-dvh max-w-[480px]">
        <header className="sticky top-0 z-10 flex min-h-11 items-center border-b border-line bg-bg/80 px-[max(0.25rem,var(--safe-left))] pt-[var(--safe-top)] backdrop-blur-xl">
          <button
            type="button"
            onClick={goBack}
            className="flex min-h-11 items-center gap-0.5 pl-2 pr-3 text-body text-accent"
          >
            <svg width="12" height="20" viewBox="0 0 12 20" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M10 2 2 10l8 8" />
            </svg>
            {backLabel}
          </button>
          <h1 className="pointer-events-none absolute inset-x-0 bottom-0 flex min-h-11 items-center justify-center text-body font-semibold">
            {title}
          </h1>
        </header>

        <div className="flex flex-col gap-6 px-[max(1rem,var(--safe-left))] pb-[calc(var(--safe-bottom)+2rem)] pr-[max(1rem,var(--safe-right))] pt-4">
          {children}
        </div>
      </div>
    </motion.div>
  )
}
