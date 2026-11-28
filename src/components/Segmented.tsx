import { motion } from 'motion/react'
import { useId, type KeyboardEvent } from 'react'

interface SegmentedProps<T extends string> {
  options: readonly { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
  ariaLabel: string
}

/** iOS 風のセグメントコントロール（期間の切り替えなど）。つまみは選択に合わせてすべる。 */
export function Segmented<T extends string>({ options, value, onChange, ariaLabel }: SegmentedProps<T>) {
  const thumbId = useId()

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (step === 0) return
    e.preventDefault()
    const idx = options.findIndex((o) => o.value === value)
    const next = options[(idx + step + options.length) % options.length]
    if (next) onChange(next.value)
  }

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      onKeyDown={onKeyDown}
      className="flex gap-0.5 rounded-control bg-surface-2 p-0.5"
    >
      {options.map((o) => {
        const selected = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(o.value)}
            className={`relative min-h-11 flex-1 rounded-[10px] px-2 text-label font-medium ${
              selected ? 'text-text' : 'text-sub'
            }`}
          >
            {selected && (
              <motion.span
                layoutId={thumbId}
                transition={{ type: 'spring', stiffness: 500, damping: 40 }}
                className="absolute inset-0 rounded-[10px] bg-surface shadow-[0_1px_3px_rgb(0_0_0/0.12)]"
              />
            )}
            <span className="relative">{o.label}</span>
          </button>
        )
      })}
    </div>
  )
}
