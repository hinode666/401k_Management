/** オンボーディングの進み具合（現在の位置のドット）。読み上げ用に「3つのうち1つ目」を付ける。 */
export function StepDots({ current, total }: { current: number; total: number }) {
  return (
    <div role="img" aria-label={`${total}つのうち${current}つ目`} className="flex justify-center gap-2">
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className={`h-2 rounded-full transition-all ${i + 1 === current ? 'w-6 bg-accent' : 'w-2 bg-line'}`}
        />
      ))}
    </div>
  )
}
