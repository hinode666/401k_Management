import { useRef, useState } from 'react'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { SubScreen } from '../components/SubScreen'
import { Group, Row } from '../components/SettingsList'
import { formatManInt } from '../domain/format'
import { formatYmLong } from '../domain/month'
import type { AppData } from '../domain/schema'
import { pushRoute, resetRoutes } from '../nav/router'
import { useAppStore } from '../store/appStore'
import { checkBackupFile, exportNow } from '../store/backupActions'
import { summarizeBackup } from '../store/backup'
import { usePersistStatus } from '../store/persistStatus'
import { showToast } from '../store/toastStore'

function formatDateTime(iso: string | null): string {
  if (!iso) return 'まだありません'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 ${hh}:${mm}`
}

type ImportState =
  | { kind: 'idle' }
  | { kind: 'error'; message: string }
  | { kind: 'confirm'; data: AppData }

/** 設定画面（7.9）：iOS の設定アプリ風のグループリスト。 */
export function SettingsScreen({ backLabel }: { backLabel: string }) {
  const data = useAppStore((s) => s.data)!
  const lastExportedAt = useAppStore((s) => s.lastExportedAt)
  const replaceAll = useAppStore((s) => s.replaceAll)
  const resetAll = useAppStore((s) => s.resetAll)
  const persisted = usePersistStatus((s) => s.persisted)
  const fileRef = useRef<HTMLInputElement>(null)

  const [imp, setImp] = useState<ImportState>({ kind: 'idle' })
  const [wipe, setWipe] = useState<0 | 1 | 2>(0)

  const onFile = async (file: File | undefined) => {
    if (!file) return
    const result = await checkBackupFile(file)
    // 同じファイルをもう一度選べるように、選択を空に戻す
    if (fileRef.current) fileRef.current.value = ''
    setImp(result.ok ? { kind: 'confirm', data: result.data } : { kind: 'error', message: result.message })
  }

  const summary = imp.kind === 'confirm' ? summarizeBackup(imp.data) : null

  return (
    <SubScreen title="設定" backLabel={backLabel}>
      <Group title="目標">
        <Row
          label="目標額・目標時期"
          value={`${formatManInt(data.goal.amount)}・${formatYmLong(data.goal.ym)}`}
          stacked
          chevron
          onClick={() => pushRoute('goal-edit')}
        />
        <Row label="目標を見直す" chevron onClick={() => pushRoute('goal-review')} />
        <Row
          label="見直しの履歴"
          value={`${data.segments.length}件`}
          chevron
          onClick={() => pushRoute('review-history')}
        />
      </Group>

      <Group
        title="データ"
        footer="データはこの端末のブラウザの中だけに保存されます。機種変更や、ブラウザのデータ消去に備えて、ときどき書き出してください。"
      >
        <Row label="バックアップを書き出す" onClick={() => void exportNow()} />
        <Row label="バックアップから読み込む" onClick={() => fileRef.current?.click()} />
        <Row label="最後に書き出した日" value={formatDateTime(lastExportedAt)} />
        <Row
          label="データの保護"
          value={persisted === true ? '有効' : persisted === false ? '未許可' : '未確認'}
        />
      </Group>

      <Group title="その他">
        <Row label="バージョン" value={__APP_VERSION__} />
        <Row label="すべてのデータを削除" destructive onClick={() => setWipe(1)} />
      </Group>

      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(e) => void onFile(e.target.files?.[0])}
      />

      {/* 読み込みに失敗：理由を見せる。今のデータは変更しない */}
      <ConfirmDialog
        open={imp.kind === 'error'}
        onOpenChange={(open) => !open && setImp({ kind: 'idle' })}
        title="読み込めませんでした"
        description={
          <>
            {imp.kind === 'error' ? imp.message : ''}
            <br />
            今のデータは変更されていません。
          </>
        }
        confirmLabel="OK"
        cancelLabel={null}
        onConfirm={() => setImp({ kind: 'idle' })}
      />

      {/* 読み込み前に内容を見せて確認する */}
      <ConfirmDialog
        open={imp.kind === 'confirm'}
        onOpenChange={(open) => !open && setImp({ kind: 'idle' })}
        title="今のデータを置き換えますか？"
        description={
          summary ? (
            <>
              <strong className="text-text">
                記録{summary.recordCount}件・目標{formatManInt(summary.goalAmount)}
              </strong>
              （{formatYmLong(summary.goalYm)}）のデータで、今のデータを置き換えます。置き換えた内容は元に戻せません。
            </>
          ) : null
        }
        confirmLabel="置き換える"
        onConfirm={() => {
          if (imp.kind !== 'confirm') return
          replaceAll(imp.data)
          setImp({ kind: 'idle' })
          showToast('バックアップから読み込みました')
        }}
      />

      {/* すべて削除：2段階の確認 */}
      <ConfirmDialog
        open={wipe === 1}
        onOpenChange={(open) => !open && setWipe(0)}
        title="すべてのデータを削除しますか？"
        description="記録・目標・見直しの履歴が、この端末から削除されます。先にバックアップを書き出しておくことをおすすめします。"
        confirmLabel="削除に進む"
        destructive
        onConfirm={() => setTimeout(() => setWipe(2), 0)}
      />
      <ConfirmDialog
        open={wipe === 2}
        onOpenChange={(open) => !open && setWipe(0)}
        title="本当に削除しますか？"
        description="この操作は取り消せません。"
        confirmLabel="すべて削除する"
        destructive
        onConfirm={() => {
          setWipe(0)
          resetAll()
          resetRoutes()
          showToast('すべてのデータを削除しました')
        }}
      />
    </SubScreen>
  )
}
