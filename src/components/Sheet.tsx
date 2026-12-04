import { useEffect, useRef, type ReactNode } from 'react'
import { Drawer } from 'vaul'
import { useKeyboardInset } from '../hooks/useKeyboardInset'

interface SheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  /** 読み上げ用の説明（画面には出さない） */
  description: string
  children: ReactNode
  /** ヘッダーの右側のボタン（保存など） */
  action?: ReactNode
}

/** キーボードが出きるまで待ってから、入力中の欄を見える位置へ寄せる */
const KEYBOARD_SETTLE_MS = 350

/**
 * vaul のボトムシートを包んだもの。上端は 24px の角丸、引っ張って閉じられる。
 *
 * キーボード対応：主なボタンはヘッダーに置き、下端に固定する部分は作らない（入力欄に重なるため）。
 * キーボードが出てもシートの位置と高さは変えず、隠れる高さの分だけ中身をスクロールできるようにする。
 */
export function Sheet({ open, onOpenChange, title, description, children, action }: SheetProps) {
  const inset = useKeyboardInset(open)
  const bodyRef = useRef<HTMLDivElement>(null)

  const revealFocused = () => {
    setTimeout(() => {
      const el = document.activeElement
      if (el instanceof HTMLElement && bodyRef.current?.contains(el)) {
        el.scrollIntoView({ block: 'center', behavior: 'smooth' })
      }
    }, KEYBOARD_SETTLE_MS)
  }

  // キーボードの高さが変わったときも、入力中の欄を見える位置に保つ
  useEffect(() => {
    if (inset > 0) revealFocused()
  }, [inset])

  return (
    // repositionInputs：vaul がシートを縮めて持ち上げる動きは使わない（iPhone で表示が崩れるため）
    <Drawer.Root open={open} onOpenChange={onOpenChange} repositionInputs={false}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-40" style={{ background: 'var(--overlay)' }} />
        <Drawer.Content className="fixed inset-x-0 bottom-0 z-50 mx-auto flex h-[92dvh] max-w-[480px] flex-col rounded-t-sheet bg-surface outline-none">
          <div aria-hidden className="mx-auto mt-2 h-1.5 w-10 shrink-0 rounded-full bg-line" />
          {/* 「キャンセル」・タイトル・右のボタンが、文字が大きいときも重ならないよう、3 列のグリッドにする */}
          <header className="grid min-h-11 shrink-0 grid-cols-[minmax(max-content,1fr)_auto_minmax(max-content,1fr)] items-center border-b border-line px-2">
            <Drawer.Close className="flex min-h-11 items-center justify-self-start px-2 text-body text-accent">
              キャンセル
            </Drawer.Close>
            <Drawer.Title className="px-1 text-center text-body font-semibold">{title}</Drawer.Title>
            <div className="justify-self-end">{action}</div>
          </header>
          <Drawer.Description className="sr-only">{description}</Drawer.Description>
          <div
            ref={bodyRef}
            onFocus={revealFocused}
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-3"
            style={{ paddingBottom: `calc(${inset}px + var(--safe-bottom) + 24px)` }}
          >
            {children}
          </div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  )
}
