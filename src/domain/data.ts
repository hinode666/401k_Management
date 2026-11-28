/** AppData の状態遷移（純粋関数）。ストアはこれを呼ぶだけにする。結果は必ずスキーマで検証する。 */
import { addSegment, goalFromSegments, validateSegment } from './curve'
import { compareYm, type YearMonth } from './month'
import { appDataSchema, CURRENT_VERSION, type AppData, type Goal, type MonthlyRecord, type Segment } from './schema'

function finalize(data: AppData): AppData {
  const sorted = [...data.records].sort((a, b) => compareYm(a.ym, b.ym))
  return appDataSchema.parse({ ...data, records: sorted })
}

/** オンボーディング完了時：最初の区間は「その月・その運用額」を開始点とする（7.6）。 */
export function createInitialData(record: MonthlyRecord, goal: Goal): AppData {
  return finalize({
    version: CURRENT_VERSION,
    records: [record],
    goal,
    segments: [
      { startYm: record.ym, startValue: record.value, targetYm: goal.ym, targetAmount: goal.amount },
    ],
  })
}

/**
 * 記録を追加する。同じ月があれば置き換える。
 * 2区間目以降の開始月の記録を直す場合は、その区間の開始額も新しい運用額に合わせる
 * （開始額＝その月の運用額、という決まりを保つ。その月より前の目標額は変わらない）。
 */
export function upsertRecord(data: AppData, record: MonthlyRecord): AppData {
  const records = [...data.records.filter((r) => r.ym !== record.ym), record]
  const segments = data.segments.map((s, i) =>
    i >= 1 && s.startYm === record.ym ? { ...s, startValue: record.value } : s,
  )
  return finalize({ ...data, records, segments })
}

export class RecordInUseError extends Error {
  constructor(public readonly ym: YearMonth) {
    super(`${ym} は目標の見直しの開始点のため、削除できません`)
    this.name = 'RecordInUseError'
  }
}

/** 記録を削除する。目標の見直しの開始点になっている月は削除できない。 */
export function removeRecord(data: AppData, ym: YearMonth): AppData {
  if (data.segments.some((s, i) => i >= 1 && s.startYm === ym)) throw new RecordInUseError(ym)
  return finalize({ ...data, records: data.records.filter((r) => r.ym !== ym) })
}

/** 目標額・目標時期を変更する（7.7）。最後の区間の目標と goal を更新する。 */
export function updateGoal(data: AppData, goal: Goal): AppData {
  const last = data.segments[data.segments.length - 1]!
  const issues = validateSegment({ ...last, targetYm: goal.ym, targetAmount: goal.amount })
  if (issues.length > 0) throw new Error(`目標が不正です: ${issues.join(', ')}`)
  const segments: Segment[] = [
    ...data.segments.slice(0, -1),
    { ...last, targetYm: goal.ym, targetAmount: goal.amount },
  ]
  return finalize({ ...data, segments, goal: goalFromSegments(segments) })
}

/** 目標を見直す（7.8）。区間を1つ追加し、goal を同期する。開始額は開始月の記録から取る。 */
export function reviseGoal(
  data: AppData,
  input: { startYm: YearMonth; targetYm: YearMonth; targetAmount: number },
): AppData {
  const record = data.records.find((r) => r.ym === input.startYm)
  if (!record) throw new Error('開始月は、記録がある月から選んでください')
  const segments = addSegment(data.segments, {
    startYm: input.startYm,
    startValue: record.value,
    targetYm: input.targetYm,
    targetAmount: input.targetAmount,
  })
  return finalize({ ...data, segments, goal: goalFromSegments(segments) })
}
