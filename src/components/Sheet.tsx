import type { ReactNode } from 'react'
import { Drawer } from 'vaul'

interface SheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  /** 読み上げ用の説明（画面には出さない） */
  description: string
  children: ReactNode
  /** 下端に固定する部分（保存ボタンなど） */
  footer?: ReactNode
}

/** vaul のボトムシートを包んだもの。上端は 24px の角丸、引っ張って閉じられる。 */
export function Sheet({ open, onOpenChange, title, description, children, footer }: SheetProps) {
  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-40" style={{ background: 'var(--overlay)' }} />
        <Drawer.Content className="fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[92dvh] max-w-[480px] flex-col rounded-t-sheet bg-surface outline-none">
          <div aria-hidden className="mx-auto mt-2 h-1.5 w-10 shrink-0 rounded-full bg-line" />
          {/* 「キャンセル」とタイトルが、文字が大きいときも重ならないよう、3 列のグリッドにする。
              左の列は「キャンセル」の幅を下回らず、余ったとき右の空き列から縮む */}
          <header className="grid min-h-11 shrink-0 grid-cols-[minmax(max-content,1fr)_auto_minmax(0,1fr)] items-center px-2">
            <Drawer.Close className="flex min-h-11 items-center justify-self-start px-2 text-body text-accent">
              キャンセル
            </Drawer.Close>
            <Drawer.Title className="px-2 text-center text-body font-semibold">{title}</Drawer.Title>
          </header>
          <Drawer.Description className="sr-only">{description}</Drawer.Description>
          <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4 pt-2">{children}</div>
          {footer && (
            <div className="shrink-0 border-t border-line px-4 pb-[max(16px,var(--safe-bottom))] pt-3">
              {footer}
            </div>
          )}
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  )
}
