/**
 * 開発用のデモデータ（開発サーバーのときだけ使う。本番ビルドには含まれない）。
 * 実在しそうな金額にならないよう、わざと規則的な数字にしてある。
 *   ?demo=1       … 今月まで記録あり
 *   ?demo=missing … 先月まで（今月が未入力）
 *   ?demo=one     … 記録1件
 *   ?demo=past    … 目標時期を過ぎた
 *   ?demo=behind  … 目標を下回っている
 *   ?demo=mixed   … 上回りから下回りに変わる
 */
import { createInitialData, reviseGoal, upsertRecord } from '../domain/data'
import { addMonths, currentYm } from '../domain/month'
import type { AppData } from '../domain/schema'

export function buildDemo(kind: string, today: Date = new Date()): AppData {
  const now = currentYm(today)
  const last = kind === 'missing' ? addMonths(now, -1) : now
  const months = kind === 'one' ? 1 : 14
  const first = addMonths(last, -(months - 1))

  const invested = (k: number) => 111_000 * (k + 1)
  // behind：最初の開始点が高く、その後ほとんど増えない（目標カーブを下回る）
  // mixed：最初は目標を上回り、途中から下回る（塗りの色の切り替わりを見る用）
  const value = (k: number) =>
    kind === 'behind'
      ? 1_000_000 - 5_000 * k
      : kind === 'mixed'
        ? k < 7
          ? 1_000_000 + 60_000 * k
          : 1_360_000 - 40_000 * (k - 6)
        : Math.round((invested(k) * 1.06) / 1000) * 1000

  const goalYm = kind === 'past' ? addMonths(now, -2) : addMonths(first, 12 * 15)
  const startValue = value(0)
  let d = createInitialData(
    { ym: first, invested: invested(0), value: startValue },
    { amount: 10_000_000, ym: goalYm },
  )
  for (let k = 1; k < months; k++) {
    d = upsertRecord(d, { ym: addMonths(first, k), invested: invested(k), value: value(k) })
  }
  if (months >= 14) {
    d = reviseGoal(d, { startYm: addMonths(first, 8), targetYm: goalYm, targetAmount: 12_000_000 })
  }
  return d
}
