import { MotionConfig } from 'motion/react'
import { useEffect } from 'react'
import { ToastHost } from './components/Toast'
import { ScreenLayers } from './nav/ScreenLayers'
import { resetRoutes, useRouteStack } from './nav/router'
import { PwaUpdater } from './pwa/PwaUpdater'
import { Onboarding } from './screens/Onboarding'
import { MainScreen } from './screens/Main'
import { useAppStore } from './store/appStore'

export function App() {
  const hasRecords = useAppStore((s) => (s.data?.records.length ?? 0) > 0)
  const stack = useRouteStack()
  const covered = hasRecords && stack.length > 0

  // 記録がない（初回・全削除のあと）ときは、重なっていた画面を閉じる
  useEffect(() => {
    if (!hasRecords && stack.length > 0) resetRoutes()
  }, [hasRecords, stack.length])

  // 画面が重なっている間は、下のメイン画面をスクロールさせない
  useEffect(() => {
    document.documentElement.style.overflow = covered ? 'hidden' : ''
    return () => {
      document.documentElement.style.overflow = ''
    }
  }, [covered])

  return (
    // 「視差効果を減らす」がオンなら、Motion のアニメーションを止める
    <MotionConfig reducedMotion="user">
      {hasRecords ? (
        <>
          {/* 上に画面が重なっている間は、下のメイン画面を操作・読み上げの対象から外す */}
          <div inert={covered}>
            <MainScreen />
          </div>
          <ScreenLayers />
        </>
      ) : (
        <Onboarding />
      )}
      <ToastHost />
      <PwaUpdater />
    </MotionConfig>
  )
}
