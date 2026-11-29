/** 「共有 → ホーム画面に追加」の手順を示す図（自作 SVG。外部の画像は使わない）。 */
export function HomeScreenGuide() {
  return (
    <ol className="flex flex-col gap-4">
      <Step n={1} text="画面下の「共有」ボタン（四角から矢印が出たマーク）をタップします。">
        <svg viewBox="0 0 240 64" role="img" aria-label="Safari 下部のバーの右寄りにある共有ボタン" className="w-full">
          <rect x="1" y="1" width="238" height="62" rx="16" className="fill-surface-2 stroke-line" />
          <g className="stroke-sub" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="m38 32-8 0m8 0 4-6m-4 6 4 6" opacity=".0" />
            <path d="M28 22 20 32l8 10" />
            <path d="M58 22l8 10-8 10" opacity=".35" />
          </g>
          <circle cx="150" cy="32" r="21" className="fill-accent" opacity=".15" />
          <g className="stroke-accent" fill="none" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <path d="M150 38V20m0 0-6 6m6-6 6 6" />
            <path d="M142 29h-4v14h24V29h-4" />
          </g>
          <rect x="196" y="22" width="22" height="20" rx="4" className="stroke-sub" fill="none" strokeWidth="2" opacity=".6" />
        </svg>
      </Step>
      <Step n={2} text="メニューを下へスクロールして「ホーム画面に追加」を選びます。">
        <svg viewBox="0 0 240 92" role="img" aria-label="共有メニューの中の「ホーム画面に追加」" className="w-full">
          <rect x="1" y="1" width="238" height="90" rx="16" className="fill-surface-2 stroke-line" />
          <rect x="16" y="14" width="208" height="20" rx="6" className="fill-line" opacity=".6" />
          <rect x="16" y="40" width="208" height="38" rx="8" className="fill-accent" opacity=".15" />
          <rect x="16" y="40" width="208" height="38" rx="8" fill="none" className="stroke-accent" strokeWidth="2" />
          <g className="stroke-accent" fill="none" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="28" y="49" width="20" height="20" rx="5" />
            <path d="M38 54v10M33 59h10" />
          </g>
          <text x="60" y="64" className="fill-text" fontSize="13" fontWeight="600">ホーム画面に追加</text>
        </svg>
      </Step>
      <Step n={3} text="右上の「追加」をタップします。ホーム画面にできたアイコンから開き直してください。">
        <svg viewBox="0 0 240 64" role="img" aria-label="追加ボタン" className="w-full">
          <rect x="1" y="1" width="238" height="62" rx="16" className="fill-surface-2 stroke-line" />
          <text x="20" y="38" className="fill-sub" fontSize="13">キャンセル</text>
          <rect x="168" y="14" width="56" height="36" rx="18" className="fill-accent" opacity=".15" />
          <text x="196" y="38" textAnchor="middle" className="fill-accent" fontSize="14" fontWeight="700">追加</text>
        </svg>
      </Step>
    </ol>
  )
}

function Step({ n, text, children }: { n: number; text: string; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent text-label font-semibold text-on-accent">
        {n}
      </span>
      <div className="min-w-0 flex-1">
        <p className="mb-2 text-label leading-relaxed">{text}</p>
        <div className="max-w-[288px]">{children}</div>
      </div>
    </li>
  )
}
