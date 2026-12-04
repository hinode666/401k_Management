import { useId } from 'react'
import { isYearMonth, type YearMonth } from '../domain/month'

interface MonthPickerProps {
  label: string
  value: YearMonth
  onChange: (ym: YearMonth) => void
  min?: YearMonth
  max?: YearMonth
  disabled?: boolean
  /** 欄の下の補足（「この月は記録済みです」など） */
  hint?: string | null
}

/**
 * 年月の選択。ブラウザ標準の月入力を使う（iPhone では標準のホイール式ピッカーが開く）。
 * 値は "YYYY-MM"。空にされたときは変更を無視して前の値を保つ。
 */
export function MonthPicker({ label, value, onChange, min = '2000-01', max, disabled, hint }: MonthPickerProps) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-label font-medium text-sub">
        {label}
      </label>
      <input
        id={id}
        type="month"
        lang="ja"
        value={value}
        min={min}
        max={max}
        disabled={disabled}
        onChange={(e) => {
          if (isYearMonth(e.target.value)) onChange(e.target.value)
        }}
        aria-describedby={hint ? `${id}-hint` : undefined}
        // iPhone の Safari では、月・日付の入力欄が中身の幅に引っ張られて、枠からはみ出す
        // （width: 100% でも伸びる）。min-width: 0 / max-width で親の幅に収め、appearance を外して
        // 金額欄（YenField）と同じ見た目・同じ幅にする。値の文字は、iOS が中央寄せにするので左にそろえる
        // appearance を外すと、iOS は値を上寄せにする。上下の余白（12px）＋行の高さ（28px）＝52px で中央にそろえる
        className="box-border block h-13 w-full min-w-0 max-w-full appearance-none rounded-control bg-surface-2 px-4 py-3 text-left font-medium leading-7 text-text disabled:text-sub [&::-webkit-date-and-time-value]:m-0 [&::-webkit-date-and-time-value]:min-h-7 [&::-webkit-date-and-time-value]:text-left [&::-webkit-date-and-time-value]:leading-7"
        style={{ fontSize: 'max(16px, var(--text-body))', WebkitAppearance: 'none' }}
      />
      {hint && (
        <p id={`${id}-hint`} className="mt-1.5 text-caption text-sub">
          {hint}
        </p>
      )}
    </div>
  )
}
