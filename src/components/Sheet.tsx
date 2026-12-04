import { useCallback, useEffect, useRef, type ReactNode } from 'react'
import { Drawer } from 'vaul'
import { useKeyboardViewport } from '../hooks/useKeyboardViewport'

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

/** キーボードが出きるまで待ってから、入力中の欄が見えるようにする */
const KEYBOARD_SETTLE_MS = 300
/** 入力欄の下に残す余白（欄の下の万円表示まで見えるように） */
const REVEAL_MARGIN = 28

/**
 * vaul のボトムシートを包んだもの。上端は 24px の角丸、引っ張って閉じられる。
 *
 * キーボード対応：
 *  - 主なボタンはヘッダーに置き、下端に固定する部分は作らない（入力欄に重なるため）。
 *  - キーボードが出ている間は、シートを「実際に見えている範囲」にぴったり合わせる。iPhone は
 *    入力欄を選ぶと見えている範囲をずらすので、合わせないとヘッダーや上の欄が画面の外へ出る。
 *  - スクロールはシートの中だけで行う（scrollIntoView は外側まで動かすので使わない）。
 */
export function Sheet({ open, onOpenChange, title, description, children, action }: SheetProps) {
  const keyboard = useKeyboardViewport(open)
  const bodyRef = useRef<HTMLDivElement>(null)

  const revealFocused = useCallback(() => {
    setTimeout(() => {
      const body = bodyRef.current
      const el = document.activeElement
      if (!body || !(el instanceof HTMLElement) || !body.contains(el)) return
      const b = body.getBoundingClientRect()
      const r = el.getBoundingClientRect()
      // 見えていない分だけ動かす（上の欄は、できるだけ見えたままにする）
      const below = r.bottom + REVEAL_MARGIN - b.bottom
      if (below > 0) body.scrollTop += below
      else if (r.top < b.top) body.scrollTop -= b.top - r.top + REVEAL_MARGIN
    }, KEYBOARD_SETTLE_MS)
  }, [])

  const height = keyboard?.height
  useEffect(() => {
    if (height !== undefined) revealFocused()
  }, [height, revealFocused])

  return (
    // repositionInputs：vaul がシートを縮めて持ち上げる動きは使わない（iPhone で表示が崩れるため）
    <Drawer.Root open={open} onOpenChange={onOpenChange} repositionInputs={false}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-40" style={{ background: 'var(--overlay)' }} />
        <Drawer.Content
          className="fixed inset-x-0 bottom-0 z-50 mx-auto flex h-[92dvh] max-w-[480px] flex-col rounded-t-sheet bg-surface outline-none"
          style={
            keyboard
              ? {
                  top: `calc(${keyboard.top}px + var(--safe-top))`,
                  height: `calc(${keyboard.height}px - var(--safe-top))`,
                  bottom: 'auto',
                }
              : undefined
          }
        >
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
            style={{ paddingBottom: keyboard ? 24 : 'calc(var(--safe-bottom) + 24px)' }}
          >
            {children}
          </div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  )
}
