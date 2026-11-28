import { AnimatePresence, motion } from 'motion/react'
import { useEffect } from 'react'
import { useToastStore } from '../store/toastStore'

const AUTO_DISMISS_MS = 3000

/** 画面上部に出る完了の通知。role="status" で読み上げる。persistent なものは自動で消さない。 */
export function ToastHost() {
  const toast = useToastStore((s) => s.toast)
  const dismiss = useToastStore((s) => s.dismiss)

  useEffect(() => {
    if (!toast || toast.persistent) return
    const t = setTimeout(dismiss, AUTO_DISMISS_MS)
    return () => clearTimeout(t)
  }, [toast, dismiss])

  return (
    <div
      className="pointer-events-none fixed inset-x-0 top-0 z-[60] flex justify-center px-4"
      style={{ paddingTop: 'calc(var(--safe-top) + 0.5rem)' }}
    >
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            role="status"
            initial={{ opacity: 0, y: -16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ type: 'spring', stiffness: 400, damping: 35 }}
            className="pointer-events-auto flex min-h-11 items-center gap-3 rounded-full bg-text px-5 py-2 text-label font-medium text-bg shadow-[0_4px_24px_rgb(0_0_0/0.25)]"
          >
            <span>{toast.message}</span>
            {toast.actionLabel && toast.onAction && (
              <button
                type="button"
                onClick={() => {
                  toast.onAction?.()
                  dismiss()
                }}
                className="-my-1 min-h-11 font-semibold underline underline-offset-2"
              >
                {toast.actionLabel}
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
