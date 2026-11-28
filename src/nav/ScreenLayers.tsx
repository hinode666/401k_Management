import { AnimatePresence } from 'motion/react'
import { GoalEditScreen } from '../screens/GoalEdit'
import { GoalReviewScreen } from '../screens/GoalReview'
import { ReviewHistoryScreen } from '../screens/ReviewHistory'
import { SettingsScreen } from '../screens/Settings'
import { useRouteStack, type Route } from './router'

function Layer({ route, backLabel }: { route: Route; backLabel: string }) {
  switch (route) {
    case 'settings':
      return <SettingsScreen backLabel={backLabel} />
    case 'goal-edit':
      return <GoalEditScreen backLabel={backLabel} />
    case 'goal-review':
      return <GoalReviewScreen backLabel={backLabel} />
    case 'review-history':
      return <ReviewHistoryScreen backLabel={backLabel} />
  }
}

/** メイン画面の上に重ねる画面。下の画面は残したまま、右からスライドして重なる。 */
export function ScreenLayers() {
  const stack = useRouteStack()
  return (
    <AnimatePresence>
      {stack.map((route, i) => (
        <Layer key={route} route={route} backLabel={i === 0 ? '年金' : '設定'} />
      ))}
    </AnimatePresence>
  )
}
