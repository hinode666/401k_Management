import { SubScreen } from '../components/SubScreen'
import { segmentAnnualRate } from '../domain/curve'
import { formatManInt, formatPercent, formatPlainYen } from '../domain/format'
import { formatYmLong } from '../domain/month'
import { useAppStore } from '../store/appStore'

/** 見直しの履歴（区間の一覧）。新しい区間が上。 */
export function ReviewHistoryScreen({ backLabel }: { backLabel: string }) {
  const data = useAppStore((s) => s.data)!
  const rows = data.segments.map((s, i) => ({ s, i, current: i === data.segments.length - 1 })).reverse()

  return (
    <SubScreen title="見直しの履歴" backLabel={backLabel}>
      <ul className="flex flex-col gap-3">
        {rows.map(({ s, i, current }) => (
          <li key={s.startYm} className="rounded-card bg-surface p-4 shadow-card">
            <div className="flex items-center justify-between gap-2">
              <p className="text-body font-semibold">
                {formatYmLong(s.startYm)}〜{i === 0 && <span className="ml-1 text-label font-normal text-sub">（最初）</span>}
              </p>
              {current && (
                <span className="rounded-full bg-accent px-3 py-0.5 text-caption font-semibold text-on-accent">現在</span>
              )}
            </div>
            <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-label">
              <dt className="text-sub">開始額</dt>
              <dd className="text-right">{formatPlainYen(s.startValue).number}万円</dd>
              <dt className="text-sub">目標</dt>
              <dd className="text-right">
                {formatManInt(s.targetAmount)}（{formatYmLong(s.targetYm)}）
              </dd>
              <dt className="text-sub">必要成長率（掛金込み）</dt>
              <dd className="text-right">年 {formatPercent(segmentAnnualRate(s))}</dd>
            </dl>
          </li>
        ))}
      </ul>
      <p className="px-1 text-label leading-relaxed text-sub">
        過去の月の差額は、その当時の区間のカーブのまま固定されています。
      </p>
    </SubScreen>
  )
}
