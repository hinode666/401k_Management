import { formatGap, formatPlainYen, formatSignedYen, type Tone, type Unit } from '../domain/format'

const TONE_CLASS: Record<Tone, string> = {
  ahead: 'text-ahead',
  behind: 'text-behind',
  even: 'text-text',
}

interface MoneyProps {
  yen: number
  /** 符号を付け、目標以上は緑・未満は橙で表示する（差額・損益用） */
  signed?: boolean
  /** カウントアップ中などに単位を固定する */
  forceUnit?: Unit
  /** 単位に付けるクラス（既定は数字の 55% の大きさ） */
  unitClassName?: string
  className?: string
}

/**
 * 円 → 万円の変換、符号、色、読み上げ文をまとめた部品。
 * 見た目の文字は aria-hidden にして、VoiceOver には読み上げ文だけを渡す。
 */
export function Money({ yen, signed = false, forceUnit, unitClassName = 'text-[0.55em] font-semibold', className = '' }: MoneyProps) {
  const f = signed ? formatGap(yen, forceUnit) : formatPlainYen(yen)
  const tone: Tone = signed ? formatSignedYen(yen, forceUnit).tone : 'even'
  return (
    <span className={`${signed ? TONE_CLASS[tone] : ''} ${className}`}>
      <span aria-hidden="true" className="whitespace-nowrap">
        {f.number}
        <span className={`ml-0.5 ${unitClassName}`}>{f.unit}</span>
      </span>
      <span className="sr-only">{f.spoken}</span>
    </span>
  )
}
