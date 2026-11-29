import * as AlertDialog from '@radix-ui/react-alert-dialog'
import type { ReactNode } from 'react'

interface ConfirmDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: ReactNode
  confirmLabel: string
  /** null にすると「キャンセル」を出さない（エラーの通知など、OK だけのとき） */
  cancelLabel?: string | null
  /** 削除など。確認ボタンを赤にする（赤は削除専用） */
  destructive?: boolean
  onConfirm: () => void
}

/** 上書き・削除などの確認。Radix の AlertDialog（フォーカスの閉じ込めと復帰は標準動作）。 */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  cancelLabel = 'キャンセル',
  destructive = false,
  onConfirm,
}: ConfirmDialogProps) {
  return (
    <AlertDialog.Root open={open} onOpenChange={onOpenChange}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 z-[70]" style={{ background: 'var(--overlay)' }} />
        <AlertDialog.Content className="fixed left-1/2 top-1/2 z-[71] w-[min(352px,calc(100vw-32px))] -translate-x-1/2 -translate-y-1/2 rounded-card bg-surface p-5 shadow-[0_8px_40px_rgb(0_0_0/0.3)] outline-none">
          <AlertDialog.Title className="text-body font-semibold leading-snug">{title}</AlertDialog.Title>
          <AlertDialog.Description asChild>
            <div className="mt-2 text-label leading-relaxed text-sub">{description}</div>
          </AlertDialog.Description>
          <div className="mt-5 flex flex-col gap-2">
            <AlertDialog.Action
              onClick={onConfirm}
              className={`min-h-11 rounded-control px-4 font-semibold ${
                destructive ? 'bg-delete text-on-delete' : 'bg-accent text-on-accent'
              }`}
            >
              {confirmLabel}
            </AlertDialog.Action>
            {cancelLabel !== null && (
              <AlertDialog.Cancel className="min-h-11 rounded-control bg-surface-2 px-4 font-semibold text-text">
                {cancelLabel}
              </AlertDialog.Cancel>
            )}
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}
