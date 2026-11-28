interface BottomBarProps {
  label: string
  onClick: () => void
}

/** 画面下端、ホームバーの上に固定するボタン。背景はすりガラス。 */
export function BottomBar({ label, onClick }: BottomBarProps) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-bg/80 backdrop-blur-xl">
      <div className="mx-auto max-w-[480px] px-[max(1rem,var(--safe-left))] pb-[max(0.75rem,var(--safe-bottom))] pt-3">
        <button
          type="button"
          onClick={onClick}
          className="min-h-[3.25rem] w-full rounded-control bg-accent px-4 text-body font-semibold text-on-accent"
        >
          {label}
        </button>
      </div>
    </div>
  )
}
