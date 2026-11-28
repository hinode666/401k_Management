import { useEffect } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { showToast } from '../store/toastStore'

/**
 * Service Worker の登録と、新しいバージョンの案内。
 * 新しい版が見つかったら「新しいバージョンがあります　更新」のトーストを出す（自動では消さない）。
 * 勝手に再読み込みはしない。「更新」を押したときだけ切り替える。
 */
export function PwaUpdater() {
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW()

  useEffect(() => {
    if (!needRefresh) return
    showToast('新しいバージョンがあります', {
      actionLabel: '更新',
      persistent: true,
      onAction: () => void updateServiceWorker(true),
    })
  }, [needRefresh, updateServiceWorker])

  return null
}
