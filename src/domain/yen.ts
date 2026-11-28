/** 金額欄の入力まわり（純粋関数）。 */

export const MAX_YEN_DIGITS = 13

/** 入力された文字列から数字だけを取り出す（全角数字も半角にする）。 */
export function digitsOnly(raw: string): string {
  return raw.normalize('NFKC').replace(/\D/g, '').slice(0, MAX_YEN_DIGITS).replace(/^0+(?=\d)/, '')
}

/** 円の整数に変換。空なら null。 */
export function parseYen(raw: string): number | null {
  const d = digitsOnly(raw)
  return d === '' ? null : Number(d)
}

/** 入力中の表示：3桁ごとのカンマ。"2608000" → "2,608,000" */
export function formatYenInput(digits: string): string {
  const d = digitsOnly(digits)
  return d === '' ? '' : Number(d).toLocaleString('ja-JP')
}

/** カンマ付きの表示文字列で、先頭から数えて n 個目の数字の直後の位置。キャレットの復元用。 */
export function caretAfterDigits(formatted: string, n: number): number {
  if (n <= 0) return 0
  let seen = 0
  for (let i = 0; i < formatted.length; i++) {
    if (/\d/.test(formatted[i]!)) {
      seen++
      if (seen === n) return i + 1
    }
  }
  return formatted.length
}
