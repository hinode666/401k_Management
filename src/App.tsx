import { MotionConfig } from 'motion/react'
import { AppShell } from './components/AppShell'
import { ToastHost } from './components/Toast'
import { MainScreen } from './screens/Main'
import { useAppStore } from './store/appStore'

export function App() {
  const hasRecords = useAppStore((s) => (s.data?.records.length ?? 0) > 0)
  return (
    // 「視差効果を減らす」がオンなら、Motion のアニメーションを止める
    <MotionConfig reducedMotion="user">
      {hasRecords ? (
        <MainScreen />
      ) : (
        // 初回起動（オンボーディング）はステップ7で実装する
        <AppShell title="年金">
          <p className="text-sub">記録がありません。初回設定の画面は準備中です。</p>
        </AppShell>
      )}
      <ToastHost />
    </MotionConfig>
  )
}
