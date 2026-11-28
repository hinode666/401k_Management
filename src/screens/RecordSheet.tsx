import { useState } from 'react'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { MonthPicker } from '../components/MonthPicker'
import { Sheet } from '../components/Sheet'
import { YenField } from '../components/YenField'
import { formatYen } from '../domain/format'
import { currentYm, formatMonthShort, type YearMonth } from '../domain/month'
import {
  findRecord,
  isSegmentStart,
  JUMP_THRESHOLD_PERCENT,
  jumpWarning,
  previousRecord,
  validateRecordInput,
} from '../domain/records'
import type { AppData } from '../domain/schema'
import { parseYen } from '../domain/yen'
import { commitRecord, removeRecordWithToast } from '../store/actions'

export type SheetMode = { kind: 'new' } | { kind: 'edit'; ym: YearMonth }

interface RecordSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  mode: SheetMode
  data: AppData
}

/** シートが閉じてから値が変わるまでの間（ヒーローのカウントアップを見せるため） */
const COMMIT_DELAY_MS = 250

/**
 * 記録の入力シート。編集モード（履歴の行をタップ）も同じシートで、年月は固定。
 * 呼び出し側は、開くたびに key を変えて、入力中の状態をリセットすること。
 */
export function RecordSheet({ open, onOpenChange, mode, data }: RecordSheetProps) {
  const editing = mode.kind === 'edit'
  const initial = editing ? findRecord(data.records, mode.ym) : null
  const today = currentYm()

  const startYm = editing ? mode.ym : today
  const startExisting = editing ? initial : findRecord(data.records, today)
  const [ym, setYm] = useState<YearMonth>(startYm)
  const [invested, setInvested] = useState(startExisting ? String(startExisting.invested) : '')
  const [value, setValue] = useState(startExisting ? String(startExisting.value) : '')
  const [confirmOverwrite, setConfirmOverwrite] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const existing = findRecord(data.records, ym)
  const prev = previousRecord(data.records, ym)
  const investedYen = parseYen(invested)
  const valueYen = parseYen(value)
  const check = validateRecordInput(data, { ym, invested: investedYen, value: valueYen })
  const showError = !check.ok && check.issue === 'segment-start-zero'
  const warnText = `前月から${JUMP_THRESHOLD_PERCENT}%以上変わっています。桁を確認してください`

  const onYmChange = (next: YearMonth) => {
    setYm(next)
    const ex = findRecord(data.records, next)
    if (ex) {
      // 記録済みの月を選んだら、その値を入れて、上書きになることを示す
      setInvested(String(ex.invested))
      setValue(String(ex.value))
    }
  }

  const commit = () => {
    if (!check.ok) return
    const record = check.record
    onOpenChange(false)
    setTimeout(() => commitRecord(record), COMMIT_DELAY_MS)
  }

  const onSave = () => {
    if (!check.ok) return
    if (!editing && existing) setConfirmOverwrite(true)
    else commit()
  }

  const segmentStart = isSegmentStart(data, ym)

  return (
    <>
      <Sheet
        open={open}
        onOpenChange={onOpenChange}
        title={editing ? '記録を編集' : '記録を入力'}
        description="年月、投資額（累計）、運用額（評価額）を入力します。"
        footer={
          <button
            type="button"
            disabled={!check.ok}
            onClick={onSave}
            className="min-h-[3.25rem] w-full rounded-control bg-accent px-4 text-body font-semibold text-on-accent disabled:bg-surface-2 disabled:text-sub"
          >
            保存
          </button>
        }
      >
        <div className="flex flex-col gap-4">
          <MonthPicker
            label="年月"
            value={ym}
            onChange={onYmChange}
            max={today}
            disabled={editing}
            hint={!editing && existing ? `${formatMonthShort(ym)}は記録済みです。保存すると上書きします` : null}
          />
          <YenField
            label="投資額（累計）"
            value={invested}
            onChange={setInvested}
            previous={prev?.invested ?? null}
            warning={jumpWarning(prev?.invested ?? null, investedYen) ? warnText : null}
            enterKeyHint="next"
            autoFocus={!editing}
          />
          <YenField
            label="運用額（評価額）"
            value={value}
            onChange={setValue}
            previous={prev?.value ?? null}
            warning={jumpWarning(prev?.value ?? null, valueYen) ? warnText : null}
            error={showError ? check.message : null}
            enterKeyHint="done"
          />

          {editing && (
            <div className="mt-2 border-t border-line pt-4">
              <button
                type="button"
                disabled={segmentStart}
                onClick={() => setConfirmDelete(true)}
                className="min-h-11 w-full rounded-control border border-line bg-surface px-4 font-semibold text-delete disabled:text-sub"
              >
                この記録を削除
              </button>
              {segmentStart && (
                <p className="mt-2 text-caption text-sub">
                  目標の見直しの開始点の月のため、削除できません。
                </p>
              )}
            </div>
          )}
        </div>
      </Sheet>

      {/* 同じ月の記録がある場合の上書き確認：古い値 → 新しい値 */}
      <ConfirmDialog
        open={confirmOverwrite}
        onOpenChange={setConfirmOverwrite}
        title={`${formatMonthShort(ym)}の記録を上書きしますか？`}
        description={
          existing && check.ok ? (
            <dl className="space-y-2 text-text">
              <div>
                <dt className="text-caption text-sub">投資額</dt>
                <dd>
                  {formatYen(existing.invested)}円 → <strong>{formatYen(check.record.invested)}円</strong>
                </dd>
              </div>
              <div>
                <dt className="text-caption text-sub">運用額</dt>
                <dd>
                  {formatYen(existing.value)}円 → <strong>{formatYen(check.record.value)}円</strong>
                </dd>
              </div>
            </dl>
          ) : null
        }
        confirmLabel="上書きする"
        onConfirm={commit}
      />

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title={`${formatMonthShort(ym)}の記録を削除しますか？`}
        description="この操作は取り消せません。"
        confirmLabel="削除する"
        destructive
        onConfirm={() => {
          onOpenChange(false)
          setTimeout(() => removeRecordWithToast(ym), COMMIT_DELAY_MS)
        }}
      />
    </>
  )
}
