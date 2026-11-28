import { useId, useLayoutEffect, useRef, type ChangeEvent } from 'react'
import { formatMonthOverMonth, formatPlainYen, formatYen } from '../domain/format'
import { caretAfterDigits, digitsOnly, formatYenInput, parseYen } from '../domain/yen'
import { WarningIcon } from './icons'

interface YenFieldProps {
  label: string
  /** 数字だけの文字列（カンマなし）。表示は自動でカンマ区切りにする */
  value: string
  onChange: (digits: string) => void
  /** 前月の値。薄いプレースホルダーと「前月比」に使う */
  previous?: number | null
  /** 前月比が大きく変わったとき（桁の打ち間違いの疑い）の注意 */
  warning?: string | null
  /** エラー文（赤ではなく橙の注意色で出す） */
  error?: string | null
  autoFocus?: boolean
  enterKeyHint?: 'next' | 'done'
}

/**
 * 円の入力欄。3桁ごとのカンマを入力中に自動で入れ、右端に「円」を出す。
 * 下に万円換算と前月比を小さく表示する。文字サイズは 16px 以上（Safari の自動拡大を防ぐ）。
 */
export function YenField({
  label,
  value,
  onChange,
  previous = null,
  warning = null,
  error = null,
  autoFocus,
  enterKeyHint,
}: YenFieldProps) {
  const id = useId()
  const hintId = `${id}-hint`
  const inputRef = useRef<HTMLInputElement>(null)
  const pendingCaret = useRef<number | null>(null)
  const shown = formatYenInput(value)

  // カンマを入れ直しても、キャレットが末尾に飛ばないようにする
  useLayoutEffect(() => {
    if (pendingCaret.current !== null && inputRef.current) {
      inputRef.current.setSelectionRange(pendingCaret.current, pendingCaret.current)
      pendingCaret.current = null
    }
  }, [shown])

  const onInput = (e: ChangeEvent<HTMLInputElement>) => {
    const el = e.target
    const caret = el.selectionStart ?? el.value.length
    const digitsBefore = digitsOnly(el.value.slice(0, caret)).length
    const next = digitsOnly(el.value)
    pendingCaret.current = caretAfterDigits(formatYenInput(next), digitsBefore)
    onChange(next)
  }

  const yen = parseYen(value)
  const preview =
    yen === null ? null : (
      <>
        {formatPlainYen(yen).number}万円
        {previous !== null && <>・前月比 {formatMonthOverMonth(yen - previous)}</>}
      </>
    )

  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-label font-medium text-sub">
        {label}
      </label>
      <div className="relative">
        <input
          ref={inputRef}
          id={id}
          type="text"
          inputMode="numeric"
          enterKeyHint={enterKeyHint}
          autoComplete="off"
          autoFocus={autoFocus}
          value={shown}
          onChange={onInput}
          placeholder={previous !== null ? formatYen(previous) : '0'}
          aria-describedby={hintId}
          aria-invalid={error ? true : undefined}
          className="min-h-[3.25rem] w-full rounded-control bg-surface-2 py-2 pl-4 pr-12 text-right text-[1.0625rem] font-medium text-text placeholder:text-sub"
          style={{ fontSize: 'max(16px, 1.0625rem)' }}
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-body text-sub"
        >
          円
        </span>
      </div>
      <div id={hintId} className="mt-1.5 min-h-[1.25rem] text-caption text-sub">
        {error ? (
          <span className="inline-flex items-center gap-1 text-behind">
            <WarningIcon />
            {error}
          </span>
        ) : (
          <>
            {preview}
            {warning && (
              <span className="mt-0.5 flex items-start gap-1 text-behind">
                <WarningIcon className="mt-0.5 shrink-0" />
                {warning}
              </span>
            )}
          </>
        )}
      </div>
    </div>
  )
}
