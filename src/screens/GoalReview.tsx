import { useId, useMemo, useState } from 'react'
import { MiniCurve } from '../components/MiniCurve'
import { MonthPicker } from '../components/MonthPicker'
import { SubScreen } from '../components/SubScreen'
import { WarningIcon } from '../components/icons'
import { YenField } from '../components/YenField'
import { buildChartData } from '../domain/chartData'
import { segmentAnnualRate } from '../domain/curve'
import { formatPercent, formatPlainYen, formatYen } from '../domain/format'
import { ISSUE_MESSAGE, minTargetYm, previewRate, previewRevision, reviewCandidates } from '../domain/goalPlan'
import { formatYmLong, type YearMonth } from '../domain/month'
import { parseYen } from '../domain/yen'
import { goBack } from '../nav/router'
import { useAppStore } from '../store/appStore'
import { showToast } from '../store/toastStore'

/** 目標の見直し（7.8）：開始点を置き直し、新しい区間を追加する。過去の差額は変わらない。 */
export function GoalReviewScreen({ backLabel }: { backLabel: string }) {
  const data = useAppStore((s) => s.data)!
  const reviseGoal = useAppStore((s) => s.reviseGoal)
  const selectId = useId()
  const candidates = useMemo(() => reviewCandidates(data), [data])

  const [startYm, setStartYm] = useState<YearMonth | null>(candidates[0]?.ym ?? null)
  const [amount, setAmount] = useState(String(data.goal.amount))
  const [targetYm, setTargetYm] = useState<YearMonth>(data.goal.ym)
  const amountYen = parseYen(amount)
  const start = candidates.find((r) => r.ym === startYm) ?? null

  const rate = start
    ? previewRate({ startYm: start.ym, startValue: start.value, targetYm, targetAmount: amountYen })
    : null
  const next = useMemo(
    () =>
      start && amountYen !== null && rate?.ok
        ? previewRevision(data, { startYm: start.ym, targetYm, targetAmount: amountYen })
        : null,
    [data, start, amountYen, targetYm, rate?.ok],
  )
  const chart = useMemo(() => (next ? buildChartData(next, 'goal') : null), [next])
  const splitAtI = chart?.markers.find((m) => m.ym === startYm)?.i ?? null
  const currentRate = segmentAnnualRate(data.segments[data.segments.length - 1]!)

  const submit = () => {
    if (!start || amountYen === null || !next) return
    try {
      reviseGoal({ startYm: start.ym, targetYm, targetAmount: amountYen })
      showToast('目標を見直しました')
      goBack()
    } catch {
      showToast('見直せませんでした。入力を確認してください')
    }
  }

  if (candidates.length === 0) {
    return (
      <SubScreen title="目標を見直す" backLabel={backLabel}>
        <section className="rounded-card bg-surface p-4 shadow-card">
          <p className="text-body font-semibold">新しい開始月にできる記録がありません</p>
          <p className="mt-2 text-label leading-relaxed text-sub">
            開始点は、前回の見直し（または最初の開始月）より後の、記録がある月から選びます。記録を追加してから、
            もう一度お試しください。目標額や目標時期だけを変えたいときは、「目標額・目標時期」から変更できます。
          </p>
        </section>
      </SubScreen>
    )
  }

  return (
    <SubScreen title="目標を見直す" backLabel={backLabel}>
      <section className="flex flex-col gap-4 rounded-card bg-surface p-4 shadow-card">
        <div>
          <label htmlFor={selectId} className="mb-1.5 block text-label font-medium text-sub">
            1. 新しい開始月
          </label>
          <select
            id={selectId}
            value={startYm ?? ''}
            onChange={(e) => setStartYm(e.target.value)}
            className="box-border block min-h-13 w-full min-w-0 max-w-full rounded-control bg-surface-2 px-4 font-medium text-text"
            style={{ fontSize: 'max(16px, var(--text-body))' }}
          >
            {candidates.map((r) => (
              <option key={r.ym} value={r.ym}>
                {formatYmLong(r.ym)}（評価額 {formatPlainYen(r.value).number}万円）
              </option>
            ))}
          </select>
          {start && (
            <p className="mt-1.5 text-caption text-sub">
              開始額は、その月の評価額 {formatYen(start.value)}円 が自動で入ります
            </p>
          )}
        </div>

        <p className="-mb-2 text-label font-medium text-sub">2. 新しい目標</p>
        <YenField label="目標額" value={amount} onChange={setAmount} enterKeyHint="done" />
        <MonthPicker
          label="目標時期"
          value={targetYm}
          onChange={setTargetYm}
          min={start ? minTargetYm(start.ym) : undefined}
          max="2150-12"
        />
      </section>

      <section aria-label="プレビュー" className="rounded-card bg-surface p-4 shadow-card">
        <p className="text-label font-medium text-sub">3. プレビュー</p>
        <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <p className="text-title font-semibold">{rate?.ok ? `年 ${formatPercent(rate.rate)}` : '—'}</p>
          <p className="text-label text-sub">必要成長率（掛金込み）・いまは 年 {formatPercent(currentRate)}</p>
        </div>
        {rate?.ok && rate.high && (
          <p className="mt-1 flex items-center gap-1 text-label text-behind">
            <WarningIcon />
            かなり高い目標です
          </p>
        )}
        {rate && !rate.ok && rate.issue !== 'empty' && (
          <p className="mt-1 flex items-center gap-1 text-label text-behind">
            <WarningIcon />
            {ISSUE_MESSAGE[rate.issue]}
          </p>
        )}
        <div className="mt-3">
          {chart ? (
            <MiniCurve chart={chart} splitAtI={splitAtI} summary="過去は当時のカーブのまま、これから新しいカーブにつながるプレビュー" />
          ) : (
            <div className="h-[132px]" aria-hidden="true" />
          )}
        </div>
        <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-caption text-sub">
          <li className="flex items-center gap-1.5">
            <svg width="22" height="8" aria-hidden="true"><line x1="1" y1="4" x2="21" y2="4" className="stroke-sub" strokeWidth="1.5" strokeDasharray="4 3" /></svg>
            過去（当時のカーブのまま）
          </li>
          <li className="flex items-center gap-1.5">
            <svg width="22" height="8" aria-hidden="true"><line x1="1" y1="4" x2="21" y2="4" className="stroke-accent" strokeWidth="2.25" strokeDasharray="6 4" /></svg>
            これから（新しいカーブ）
          </li>
        </ul>
      </section>

      <div>
        <button
          type="button"
          disabled={!next}
          onClick={submit}
          className="min-h-13 w-full rounded-control bg-accent px-4 text-body font-semibold text-on-accent disabled:bg-surface-2 disabled:text-sub"
        >
          この内容で見直す
        </button>
        <p className="mt-2 px-1 text-center text-label text-sub">過去の差額は変わりません。</p>
      </div>
    </SubScreen>
  )
}
