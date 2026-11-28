import { useMemo, useState } from 'react'
import { buildChartData, chartSummaryText, type Period } from '../domain/chartData'
import type { AppData } from '../domain/schema'
import { Segmented } from './Segmented'
import { TrendChart } from './TrendChart'

const PERIODS = [
  { value: 'year', label: '直近1年' },
  { value: 'all', label: '記録すべて' },
  { value: 'goal', label: '目標まで' },
] as const

export function ChartCard({ data }: { data: AppData }) {
  const [period, setPeriod] = useState<Period>('all')
  const chart = useMemo(() => buildChartData(data, period), [data, period])
  const summary = useMemo(() => chartSummaryText(data), [data])
  if (!chart) return null

  return (
    <section aria-label="推移のグラフ" className="rounded-card bg-surface p-4 shadow-card">
      <Segmented options={PERIODS} value={period} onChange={setPeriod} ariaLabel="グラフの期間" />
      <div className="mt-3">
        <TrendChart chart={chart} summary={summary} />
      </div>
    </section>
  )
}
