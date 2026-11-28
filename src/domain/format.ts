/** 金額の整形（第11章）。入力は円単位、表示は万円（小数1桁）。符号は必ず付ける。 */

export const MINUS = '−' // U+2212

export type Tone = 'ahead' | 'behind' | 'even'
export type Unit = '万円' | '円'

/** 1,234,567 */
export function formatYen(yen: number): string {
  return Math.round(yen).toLocaleString('ja-JP')
}

/** 万円に直した数値（小数1桁、符号なし）。2,608,000 → "260.8" */
function manDigits(absYen: number): string {
  const v = Math.round(absYen / 1000) / 10
  return v.toLocaleString('ja-JP', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
}

/** 「260.8万」。signed を指定すると +/− を付ける。 */
export function formatMan(yen: number, opts: { signed?: boolean } = {}): string {
  const body = manDigits(Math.abs(yen))
  const isZero = body === '0.0'
  const sign = isZero ? '' : yen < 0 ? MINUS : opts.signed ? '+' : ''
  return `${sign}${body}万`
}

/** 目標額など、万円の整数表示。20,000,000 → "2,000万円" */
export function formatManInt(yen: number): string {
  return `${Math.round(yen / 10000).toLocaleString('ja-JP')}万円`
}

/** 「5.2%」。signed なら符号つき。 */
export function formatPercent(ratio: number, opts: { signed?: boolean; digits?: number } = {}): string {
  const digits = opts.digits ?? 1
  const v = Math.round(Math.abs(ratio) * 100 * 10 ** digits) / 10 ** digits
  const body = v.toLocaleString('ja-JP', { minimumFractionDigits: digits, maximumFractionDigits: digits })
  const isZero = v === 0
  const sign = isZero ? '' : ratio < 0 ? MINUS : opts.signed ? '+' : ''
  return `${sign}${body}%`
}

/** 前月比の表示。「+3.1万」「−0.5万」。0.0万になるときは「±0」。 */
export function formatMonthOverMonth(deltaYen: number): string {
  const s = formatMan(deltaYen, { signed: true })
  return s === '0.0万' ? '±0' : s
}

export interface SignedYen {
  tone: Tone
  /** 符号つきの数字部分。"+12.3" / "−3,200" */
  number: string
  unit: Unit
  /** VoiceOver 用。"プラス12.3万円" */
  spoken: string
}

/** 差額・損益の表示。1万円未満は円単位にして、「+0.0万円」のような誤解を避ける。 */
export function formatSignedYen(yen: number, forceUnit?: Unit): SignedYen {
  const r = Math.round(yen)
  const abs = Math.abs(r)
  const unit: Unit = forceUnit ?? (abs < 10_000 ? '円' : '万円')
  const tone: Tone = r === 0 ? 'even' : r > 0 ? 'ahead' : 'behind'
  const body = unit === '円' ? formatYen(abs) : manDigits(abs)
  const mark = r === 0 ? '' : r > 0 ? '+' : MINUS
  const word = r === 0 ? '' : r > 0 ? 'プラス' : 'マイナス'
  return { tone, number: `${mark}${body}`, unit, spoken: `${word}${body}${unit}` }
}

export interface GapText extends SignedYen {
  badge: '目標より上' | '目標より下' | '目標どおり'
}

/** 目標との差額。バッジの文字と読み上げ文まで作る（色だけに頼らない）。 */
export function formatGap(gap: number, forceUnit?: Unit): GapText {
  const s = formatSignedYen(gap, forceUnit)
  const badge = s.tone === 'ahead' ? '目標より上' : s.tone === 'behind' ? '目標より下' : '目標どおり'
  const spoken = s.tone === 'even' ? '差はありません、目標どおり' : `${s.spoken}、${badge}`
  return { ...s, badge, spoken }
}

/** 通常の金額（符号なし）の表示と読み上げ。 */
export function formatPlainYen(yen: number): { number: string; unit: Unit; spoken: string } {
  const body = manDigits(Math.abs(yen))
  const number = `${yen < 0 && body !== '0.0' ? MINUS : ''}${body}`
  return { number, unit: '万円', spoken: `${number}万円` }
}
