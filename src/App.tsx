export function App() {
  return (
    <main
      className="mx-auto max-w-[480px]"
      style={{
        paddingInline: 'max(16px, var(--safe-left), var(--safe-right))',
        paddingTop: 'calc(var(--safe-top) + 16px)',
        paddingBottom: 'calc(var(--safe-bottom) + 16px)',
      }}
    >
      <h1 className="text-[2.125rem] font-bold">年金</h1>
      <p className="mt-2 text-sub">準備中です。</p>
    </main>
  )
}
