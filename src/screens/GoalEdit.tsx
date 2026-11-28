import { useMemo, useState } from 'react'
import { MiniCurve } from '../components/MiniCurve'
import { MonthPicker } from '../components/MonthPicker'
import { SubScreen } from '../components/SubScreen'
import { WarningIcon } from '../components/icons'
import { YenField } from '../components/YenField'
import { buildChartData } from '../domain/chartData'
import { formatPercent, formatPlainYen } from '../domain/format'
import { ISSUE_MESSAGE, minTargetYm, previewGoalChange, previewRate } from '../domain/goalPlan'
import { formatYmLong, type YearMonth } from '../domain/month'
import { parseYen } from '../domain/yen'
import { goBack } from '../nav/router'
import { useAppStore } from '../store/appStore'
import { showToast } from '../store/toastStore'

/** 目標設定（7.7）：目標額と目標時期。入力に合わせて必要成長率とプレビューを更新する。 */
export function GoalEditScreen({ backLabel }: { backLabel: string }) {
  const data = useAppStore((s) => s.data)!
  const setGoal = useAppStore((s) => s.setGoal)
  const last = data.segments[data.segments.length - 1]!

  const [amount, setAmount] = useState(String(data.goal.amount))
  const [ym, setYm] = useState<YearMonth>(data.goal.ym)
  const amountYen = parseYen(amount)

  const rate = previewRate({
    startYm: last.startYm,
    startValue: last.startValue,
    targetYm: ym,
    targetAmount: amountYen,
  })
  const next = useMemo(
    () => (amountYen !== null && rate.ok ? previewGoalChange(data, { amount: amountYen, ym }) : null),
    [data, amountYen, ym, rate.ok],
  )
  const chart = useMemo(() => (next ? buildChartData(next, 'goal') : null), [next])
  const changed = amountYen !== data.goal.amount || ym !== data.goal.ym

  const save = () => {
    if (!next || amountYen === null) return
    try {
      setGoal({ amount: amountYen, ym })
      showToast('目標を更新しました')
      goBack()
    } catch {
      showToast('保存できませんでした。入力を確認してください')
    }
  }

  return (
    <SubScreen title="目標額・目標時期" backLabel={backLabel}>
      <div className="flex flex-col gap-4 rounded-card bg-surface p-4 shadow-card">
        <YenField label="目標額" value={amount} onChange={setAmount} enterKeyHint="done" />
        <MonthPicker label="目標時期" value={ym} onChange={setYm} min={minTargetYm(last.startYm)} max="2150-12" />
      </div>

      <section aria-label="必要成長率" className="rounded-card bg-surface p-4 shadow-card">
        <p className="text-label font-medium text-sub">必要成長率（掛金込み）</p>
        <p className="mt-1 text-title font-semibold">
          {rate.ok ? `年 ${formatPercent(rate.rate)}` : '—'}
        </p>
        {rate.ok && rate.high && (
          <p className="mt-1 flex items-center gap-1 text-label text-behind">
            <WarningIcon />
            かなり高い目標です
          </p>
        )}
        {!rate.ok && rate.issue !== 'empty' && (
          <p className="mt-1 flex items-center gap-1 text-label text-behind">
            <WarningIcon />
            {ISSUE_MESSAGE[rate.issue]}
          </p>
        )}
        <div className="mt-3">
          {chart ? (
            <MiniCurve
              chart={chart}
              summary={`${formatYmLong(ym)}に${formatPlainYen(amountYen ?? 0).number}万円へ向かう目標カーブ`}
            />
          ) : (
            <div className="h-[132px]" aria-hidden="true" />
          )}
        </div>
        <p className="mt-2 text-caption leading-relaxed text-sub">
          現在の区間（{formatYmLong(last.startYm)}・{formatPlainYen(last.startValue).number}万円から）の目標が
          変わります。この区間の過去の月の差額も、新しい目標で計算し直されます。過去の差額を変えたくないときは、
          「目標を見直す」を使ってください。
        </p>
      </section>

      <button
        type="button"
        disabled={!next || !changed}
        onClick={save}
        className="min-h-[3.25rem] w-full rounded-control bg-accent px-4 text-body font-semibold text-on-accent disabled:bg-surface-2 disabled:text-sub"
      >
        保存
      </button>
    </SubScreen>
  )
}
