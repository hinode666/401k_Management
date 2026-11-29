import { motion, useReducedMotion } from 'motion/react'
import { useRef, useState } from 'react'
import { formatGap } from '../domain/format'
import { formatYmLong, compareYm, type YearMonth } from '../domain/month'
import { gapForMonth } from '../domain/curve'
import type { AppData } from '../domain/schema'
import { Money } from './Money'

const DELETE_WIDTH = 88 // 左スワイプで現れる「削除」ボタンの幅（px）

interface HistoryListProps {
  data: AppData
  /** 行をタップ → 編集シート */
  onEdit: (ym: YearMonth) => void
  /** 削除ボタン（左スワイプで現れる）→ 確認 */
  onDelete: (ym: YearMonth) => void
}

/** 履歴一覧。新しい月が上。タップで編集、左スワイプで削除。 */
export function HistoryList({ data, onEdit, onDelete }: HistoryListProps) {
  const reduce = useReducedMotion()
  const [openYm, setOpenYm] = useState<YearMonth | null>(null)
  // マウスでドラッグすると、離したときにクリックも発火する。ドラッグ直後のクリックは無視する
  const justDragged = useRef(false)
  const rows = [...data.records].sort((a, b) => compareYm(b.ym, a.ym))
  if (rows.length === 0) return null

  return (
    <section aria-label="履歴" className="overflow-hidden rounded-card bg-surface shadow-card">
      <h2 className="px-4 pb-1 pt-4 text-label font-medium text-sub">履歴</h2>
      <ul>
        {rows.map((r, idx) => {
          const gap = gapForMonth(data.segments, r.ym, r.value)
          const g = gap === null ? null : formatGap(gap)
          const open = openYm === r.ym
          return (
            <li key={r.ym} className="relative overflow-hidden">
              {/* 左スワイプで現れる削除ボタン（赤は削除専用） */}
              <button
                type="button"
                tabIndex={open ? 0 : -1}
                aria-hidden={!open}
                onClick={() => {
                  setOpenYm(null)
                  onDelete(r.ym)
                }}
                className="absolute inset-y-0 right-0 flex items-center justify-center bg-delete font-semibold text-on-delete"
                style={{ width: DELETE_WIDTH }}
              >
                削除
              </button>

              <motion.div
                drag="x"
                dragDirectionLock
                dragConstraints={{ left: -DELETE_WIDTH, right: 0 }}
                dragElastic={0.08}
                dragMomentum={false}
                animate={{ x: open ? -DELETE_WIDTH : 0 }}
                transition={reduce ? { duration: 0 } : { type: 'spring', stiffness: 500, damping: 40 }}
                onDragStart={() => {
                  justDragged.current = true
                }}
                onDragEnd={(_, info) => {
                  const shouldOpen = info.offset.x < -DELETE_WIDTH / 2 || info.velocity.x < -400
                  setOpenYm(shouldOpen ? r.ym : null)
                  // クリックは離した直後に発火するので、その後で解除する
                  setTimeout(() => {
                    justDragged.current = false
                  }, 0)
                }}
                className="relative bg-surface"
                style={{ touchAction: 'pan-y' }}
              >
                <button
                  type="button"
                  onClick={() => {
                    if (justDragged.current) return
                    if (open) setOpenYm(null)
                    else onEdit(r.ym)
                  }}
                  className={`flex min-h-14 w-full flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2 pl-4 pr-4 text-left ${
                    idx > 0 ? 'border-t border-line' : ''
                  }`}
                >
                  <span className="text-body">{formatYmLong(r.ym)}</span>
                  {/* 文字が大きいときは、日付の下に金額が折り返す */}
                  <span className="ml-auto flex flex-col items-end leading-tight">
                    <Money yen={r.value} className="text-body font-medium" unitClassName="text-[0.75em]" />
                    {g && gap !== null ? (
                      <Money yen={gap} signed className="text-label font-semibold" unitClassName="text-[0.85em]" />
                    ) : (
                      <span className="text-label text-sub">—</span>
                    )}
                  </span>
                </button>
              </motion.div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
