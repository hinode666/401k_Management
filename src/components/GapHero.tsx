import { animate, useReducedMotion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { formatGap, formatManInt, formatPlainYen, type Tone } from '../domain/format'
import { formatMonthShort, formatYmLong } from '../domain/month'
import type { Summary } from '../domain/summary'
import { Money } from './Money'

const BADGE_CLASS: Record<Tone, string> = {
  ahead: 'bg-ahead-bg text-ahead',
  behind: 'bg-behind-bg text-behind',
  even: 'bg-surface-2 text-text',
}

/** 値が変わったとき、直前の表示値から新しい値までカウントアップする。動きを減らす設定では即時。 */
function useCountUp(target: number): number {
  const reduce = useReducedMotion()
  const [value, setValue] = useState(target)
  const shown = useRef(target)
  useEffect(() => {
    if (reduce || shown.current === target) {
      shown.current = target
      setValue(target)
      return
    }
    const controls = animate(shown.current, target, {
      duration: 0.7,
      ease: [0.2, 0.8, 0.2, 1],
      onUpdate: (v) => {
        shown.current = v
        setValue(v)
      },
    })
    return () => controls.stop()
  }, [target, reduce])
  return value
}

export function GapHero({ summary }: { summary: Summary }) {
  const { gap, ym, isCurrentMonth, record, target, goal, progress } = summary
  const counted = useCountUp(gap ?? 0)
  const shownGap = gap === null ? null : formatGap(gap)
  const monthLabel = `${formatMonthShort(ym)}${isCurrentMonth ? '' : '時点'}の目標との差`
  const pct = Math.max(0, Math.min(100, Math.floor(progress * 100)))

  return (
    <section aria-label="目標との差" className="rounded-card bg-surface p-4 shadow-card">
      <p className="text-label font-medium text-sub">{monthLabel}</p>

      {shownGap && gap !== null ? (
        <div className="mt-1 flex flex-wrap items-end gap-x-3 gap-y-1">
          <Money
            yen={counted}
            signed
            forceUnit={shownGap.unit}
            className="text-hero font-bold leading-none"
          />
          <span
            className={`mb-1 inline-flex min-h-7 items-center rounded-full px-3 text-label font-semibold ${BADGE_CLASS[shownGap.tone]}`}
          >
            {shownGap.badge}
          </span>
        </div>
      ) : (
        <p className="mt-1 text-title font-semibold text-sub">目標の開始前です</p>
      )}

      <p className="mt-2 text-label text-sub">
        運用額 {formatPlainYen(record.value).number}万
        {target !== null && <> ／ {formatMonthShort(ym)}の目標 {formatPlainYen(target).number}万</>}
      </p>

      <div className="mt-4">
        <div
          role="progressbar"
          aria-label="最終目標までの進み具合"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pct}
          className="h-2 overflow-hidden rounded-full bg-surface-2"
        >
          <div className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
        </div>
        <p className="mt-2 text-label text-sub">
          {formatManInt(goal.amount)}まで {pct}%・{formatYmLong(goal.ym)}
        </p>
      </div>
    </section>
  )
}
