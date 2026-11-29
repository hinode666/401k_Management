interface BottomBarProps {
  label: string
  onClick: () => void
}

/** 画面下端、ホームバーの上に固定するボタン。背景はすりガラス。 */
export function BottomBar({ label, onClick }: BottomBarProps) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-bg/80 backdrop-blur-xl">
      <div className="mx-auto max-w-[480px] px-[max(16px,var(--safe-left))] pb-[max(12px,var(--safe-bottom))] pt-3">
        <button
          type="button"
          onClick={onClick}
          className="min-h-13 w-full rounded-control bg-accent px-4 text-body font-semibold text-on-accent"
        >
          {label}
        </button>
      </div>
    </div>
  )
}
