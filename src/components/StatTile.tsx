import * as Popover from '@radix-ui/react-popover'
import type { ReactNode } from 'react'
import { InfoIcon } from './icons'

interface StatTileProps {
  label: string
  /** 値（Money など）。大きな数字の部分 */
  children: ReactNode
  /** 値の下の補足（損益率など） */
  sub?: ReactNode
  /** 指定すると「ⓘ」を出し、タップで説明を表示する */
  info?: { title: string; body: string }
}

export function StatTile({ label, children, sub, info }: StatTileProps) {
  return (
    <div className="flex min-h-[5.25rem] flex-col justify-between gap-1 rounded-card bg-surface p-4 shadow-card">
      <div className="flex items-center justify-between gap-1 text-label font-medium text-sub">
        <span className="text-balance">{label}</span>
        {info && (
          <Popover.Root>
            <Popover.Trigger
              aria-label={`${label}の説明`}
              className="-m-3 flex min-h-11 min-w-11 items-center justify-center text-sub"
            >
              <InfoIcon />
            </Popover.Trigger>
            <Popover.Portal>
              <Popover.Content
                side="top"
                align="end"
                sideOffset={4}
                collisionPadding={16}
                className="z-30 max-w-[min(20rem,calc(100vw-2rem))] rounded-control bg-surface p-4 text-label text-text shadow-[0_4px_24px_rgb(0_0_0/0.18)] outline-none ring-1 ring-line"
              >
                <p className="mb-1 font-semibold">{info.title}</p>
                <p className="leading-relaxed text-sub">{info.body}</p>
                <Popover.Arrow className="fill-surface" />
              </Popover.Content>
            </Popover.Portal>
          </Popover.Root>
        )}
      </div>
      <div className="text-title font-semibold leading-tight">{children}</div>
      {sub && <div className="text-label text-sub">{sub}</div>}
    </div>
  )
}
