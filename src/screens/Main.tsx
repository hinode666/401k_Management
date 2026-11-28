import { useMemo } from 'react'
import { AppShell } from '../components/AppShell'
import { Banner } from '../components/Banner'
import { ChartCard } from '../components/ChartCard'
import { GapHero } from '../components/GapHero'
import { WarningIcon } from '../components/icons'
import { Money } from '../components/Money'
import { StatTile } from '../components/StatTile'
import { formatMonthShort, currentYm } from '../domain/month'
import { formatPercent } from '../domain/format'
import { backupReminderDue, summarize } from '../domain/summary'
import { isStandalone } from '../lib/standalone'
import { useAppStore } from '../store/appStore'

const REQUIRED_RATE_INFO = {
  title: '必要成長率（掛金込み）',
  body: '目標に届くために、運用額が1年あたりどれだけ増える必要があるかを表します。毎月の掛金で増える分も含むので、運用の利回りとは別のものです。',
}

function GoalReachedCard() {
  return (
    <section className="rounded-card bg-surface p-4 shadow-card" aria-label="目標時期に到達しました">
      <p className="text-title font-semibold">目標時期に到達しました</p>
      <p className="mt-1 text-label text-sub">新しい目標を立てて、これからの計画を続けましょう。</p>
      {/* 目標の見直し画面はステップ7で接続する */}
      <button type="button" className="mt-4 min-h-11 w-full rounded-control bg-accent px-4 font-semibold text-on-accent">
        新しい目標を立てる
      </button>
    </section>
  )
}

export function MainScreen() {
  const data = useAppStore((s) => s.data)
  const lastExportedAt = useAppStore((s) => s.lastExportedAt)
  const summary = useMemo(() => (data ? summarize(data) : null), [data])
  if (!data || !summary) return null

  const standalone = isStandalone()
  const nowMonth = formatMonthShort(currentYm())

  // 案内バナーは同時に1つだけ。優先順位：未入力 > バックアップ > ホーム画面に追加
  let banner: React.ReactNode = null
  if (summary.missingCurrent) {
    // 入力シートはステップ6で接続する
    banner = (
      <Banner actionLabel="入力する" onAction={() => undefined}>
        {nowMonth}の記録がまだです
      </Banner>
    )
  } else if (backupReminderDue(data, lastExportedAt)) {
    banner = (
      <Banner tone="neutral" actionLabel="書き出す" onAction={() => undefined}>
        バックアップを、しばらく書き出していません
      </Banner>
    )
  } else if (!standalone) {
    banner = (
      <Banner tone="neutral">ホーム画面に追加すると、データが消えにくくなります</Banner>
    )
  }

  return (
    <AppShell title="年金" onSettings={() => undefined}>
      {banner}

      {summary.pastGoal ? <GoalReachedCard /> : <GapHero summary={summary} />}

      <div
        className="grid gap-3"
        style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 9.5rem), 1fr))' }}
      >
        <StatTile label="運用額">
          <Money yen={summary.record.value} />
        </StatTile>
        <StatTile label="投資額（拠出累計）">
          <Money yen={summary.record.invested} />
        </StatTile>
        <StatTile
          label="損益"
          sub={summary.pnlRate === null ? '—' : formatPercent(summary.pnlRate, { signed: true })}
        >
          <Money yen={summary.pnl} signed />
        </StatTile>
        <StatTile
          label="必要成長率（掛金込み）"
          info={REQUIRED_RATE_INFO}
          sub={
            summary.highRate && !summary.pastGoal ? (
              <span className="inline-flex items-center gap-1 text-behind">
                <WarningIcon />
                かなり高い目標です
              </span>
            ) : undefined
          }
        >
          {/* 目標時期を過ぎたあとは意味がないので出さない。極端に大きい値も 999% 超にまとめる */}
          <span className="whitespace-nowrap">
            {summary.pastGoal
              ? '—'
              : summary.requiredRate > 9.99
                ? '年 999%超'
                : `年 ${formatPercent(summary.requiredRate)}`}
          </span>
        </StatTile>
      </div>

      <ChartCard data={data} />

      {/* ステップ6：履歴一覧・固定ボタン */}
    </AppShell>
  )
}
