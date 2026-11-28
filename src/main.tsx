import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/tokens.css'
import { App } from './App'
import { requestPersistence } from './store/persistence'
import { usePersistStatus } from './store/persistStatus'

// データが消されにくくなるよう要求する（結果は設定画面に表示する）
void requestPersistence().then((v) => usePersistStatus.getState().set(v))

// 開発サーバーのときだけ、?demo=... でデモデータを読み込む（本番ビルドには含まれない）
if (import.meta.env.DEV) {
  const kind = new URLSearchParams(window.location.search).get('demo')
  if (kind) {
    const [{ buildDemo }, { useAppStore }] = await Promise.all([
      import('./dev/demo'),
      import('./store/appStore'),
    ])
    useAppStore.getState().replaceAll(buildDemo(kind))
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
