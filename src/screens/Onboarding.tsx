import { AnimatePresence, motion } from 'motion/react'
import { useMemo, useState, type ReactNode } from 'react'
import { HomeScreenGuide } from '../components/HomeScreenGuide'
import { MiniCurve } from '../components/MiniCurve'
import { MonthPicker } from '../components/MonthPicker'
import { StepDots } from '../components/StepDots'
import { WarningIcon } from '../components/icons'
import { YenField } from '../components/YenField'
import { buildChartData } from '../domain/chartData'
import { createInitialData } from '../domain/data'
import { formatManInt, formatPercent, formatPlainYen } from '../domain/format'
import { ISSUE_MESSAGE, minTargetYm, previewRate } from '../domain/goalPlan'
import { addMonths, currentYm, formatYmLong, type YearMonth } from '../domain/month'
import { parseYen } from '../domain/yen'
import { isStandalone } from '../lib/standalone'
import { useAppStore } from '../store/appStore'
import { showToast } from '../store/toastStore'

type Step = 'guide' | 1 | 2 | 3

const primary =
  'min-h-13 w-full rounded-control bg-accent px-4 text-body font-semibold text-on-accent disabled:bg-surface-2 disabled:text-sub'
const secondary = 'min-h-11 w-full rounded-control px-4 text-body font-semibold text-accent'

/** 初回起動（7.6）：全画面 3 ステップ（今の記録 → 目標 → 完了）。Safari のタブなら、先にホーム画面への追加を案内する。 */
export function Onboarding() {
  const complete = useAppStore((s) => s.completeOnboarding)
  const today = currentYm()
  const [step, setStep] = useState<Step>(isStandalone() ? 1 : 'guide')

  // 記録の年月（初期値は今月）。この月が、目標カーブの出発点になる
  const [startYm, setStartYm] = useState<YearMonth>(today)
  const [invested, setInvested] = useState('')
  const [value, setValue] = useState('')
  const [amount, setAmount] = useState('')
  const [targetYm, setTargetYm] = useState<YearMonth>(addMonths(today, 120))

  const investedYen = parseYen(invested)
  const valueYen = parseYen(value)
  const amountYen = parseYen(amount)
  const step1Ok = investedYen !== null && valueYen !== null && valueYen > 0

  const rate = previewRate({
    startYm,
    startValue: valueYen ?? 0,
    targetYm,
    targetAmount: amountYen,
  })
  const chart = useMemo(() => {
    if (!step1Ok || amountYen === null || !rate.ok) return null
    try {
      return buildChartData(
        createInitialData({ ym: startYm, invested: investedYen, value: valueYen }, { amount: amountYen, ym: targetYm }),
        'goal',
      )
    } catch {
      return null
    }
  }, [step1Ok, amountYen, rate.ok, startYm, investedYen, valueYen, targetYm])

  const finish = () => {
    if (investedYen === null || valueYen === null || amountYen === null || !rate.ok) return
    try {
      complete({ ym: startYm, invested: investedYen, value: valueYen }, { amount: amountYen, ym: targetYm })
    } catch {
      showToast('保存できませんでした。入力を確認してください')
    }
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-[480px] flex-col px-[max(16px,var(--safe-left))] pb-[calc(var(--safe-bottom)+16px)] pt-[calc(var(--safe-top)+20px)]">
      {step !== 'guide' && <StepDots current={step} total={3} />}

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={step}
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -24 }}
          transition={{ duration: 0.2 }}
          className="flex flex-1 flex-col"
        >
          {step === 'guide' && (
            <Page
              title="ホーム画面に追加しましょう"
              lead="ホーム画面に追加すると、アプリのように開けて、データが消えにくくなります。"
              footer={
                <button type="button" className={secondary} onClick={() => setStep(1)}>
                  このまま始める
                </button>
              }
            >
              <HomeScreenGuide />
              <p className="mt-5 rounded-card bg-surface p-4 text-label leading-relaxed shadow-card">
                追加したら、ホーム画面のアイコンから開き直して、最初の記録を入力してください。
                <span className="text-sub">
                  ブラウザの画面で入力したデータは、ホーム画面のアプリには引き継がれません。
                </span>
              </p>
            </Page>
          )}

          {step === 1 && (
            <Page
              title="今の記録を入れましょう"
              lead="投資額（拠出金の累計）と運用額（評価額）を入力します。年月は、今月でなくても選べます。この記録が、目標カーブの出発点になります。"
              footer={
                <>
                  <button type="button" className={primary} disabled={!step1Ok} onClick={() => setStep(2)}>
                    次へ
                  </button>
                </>
              }
            >
              <div className="flex flex-col gap-4 rounded-card bg-surface p-4 shadow-card">
                <MonthPicker label="年月" value={startYm} onChange={setStartYm} max={today} />
                <YenField label="投資額（累計）" value={invested} onChange={setInvested} enterKeyHint="next" autoFocus />
                <YenField
                  label="運用額（評価額）"
                  value={value}
                  onChange={setValue}
                  enterKeyHint="done"
                  error={valueYen === 0 ? '運用額は0円より大きい値を入力してください' : null}
                />
              </div>
            </Page>
          )}

          {step === 2 && (
            <Page
              title="目標を決めましょう"
              lead="いくらを、いつまでに。入力に合わせて、必要な成長率を表示します。"
              footer={
                <>
                  <button type="button" className={primary} disabled={!rate.ok} onClick={() => setStep(3)}>
                    次へ
                  </button>
                  <button type="button" className={secondary} onClick={() => setStep(1)}>
                    戻る
                  </button>
                </>
              }
            >
              <div className="flex flex-col gap-4 rounded-card bg-surface p-4 shadow-card">
                <YenField label="目標額" value={amount} onChange={setAmount} enterKeyHint="done" autoFocus />
                <MonthPicker label="目標時期" value={targetYm} onChange={setTargetYm} min={minTargetYm(startYm)} max="2150-12" />
              </div>

              <section aria-label="必要成長率" className="mt-3 rounded-card bg-surface p-4 shadow-card">
                <p className="text-label font-medium text-sub">必要成長率（掛金込み）</p>
                <p className="mt-1 text-title font-semibold">{rate.ok ? `年 ${formatPercent(rate.rate)}` : '—'}</p>
                {rate.ok && rate.high && (
                  <p className="mt-1 flex items-center gap-1 text-label text-behind">
                    <WarningIcon />
                    かなり高い目標です
                  </p>
                )}
                {!rate.ok && rate.issue !== 'empty' && (
                  <p className="mt-1 flex items-center gap-1 text-label text-behind">
                    <WarningIcon />
                    {ISSUE_MESSAGE[rate.issue]}
                  </p>
                )}
                <div className="mt-3">
                  {chart ? (
                    <MiniCurve chart={chart} summary="今の運用額から目標へ向かう目標カーブのプレビュー" />
                  ) : (
                    <div className="h-[132px]" aria-hidden="true" />
                  )}
                </div>
                <p className="mt-2 text-caption leading-relaxed text-sub">
                  掛金で増える分も含む数字です。運用の利回りとは別のものです。
                </p>
              </section>
            </Page>
          )}

          {step === 3 && (
            <Page
              title="準備ができました"
              lead="毎月1回、投資額と運用額を記録すると、目標のカーブより上か下かがひと目で分かります。"
              footer={
                <>
                  <button type="button" className={primary} onClick={finish}>
                    はじめる
                  </button>
                  <button type="button" className={secondary} onClick={() => setStep(2)}>
                    戻る
                  </button>
                </>
              }
            >
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 rounded-card bg-surface p-4 text-body shadow-card">
                <dt className="text-sub">記録の年月</dt>
                <dd className="text-right font-medium">{formatYmLong(startYm)}</dd>
                <dt className="text-sub">運用額</dt>
                <dd className="text-right font-medium">{valueYen !== null ? `${formatPlainYen(valueYen).number}万円` : '—'}</dd>
                <dt className="text-sub">目標</dt>
                <dd className="text-right font-medium">{amountYen !== null ? formatManInt(amountYen) : '—'}</dd>
                <dt className="text-sub">目標時期</dt>
                <dd className="text-right font-medium">{formatYmLong(targetYm)}</dd>
                <dt className="text-sub">必要成長率</dt>
                <dd className="text-right font-medium">{rate.ok ? `年 ${formatPercent(rate.rate)}` : '—'}</dd>
              </dl>
            </Page>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

function Page({ title, lead, children, footer }: { title: string; lead: string; children: ReactNode; footer: ReactNode }) {
  return (
    <>
      <div className="flex-1 pb-6 pt-6">
        <h1 className="text-[length:min(1.625rem,7vw)] font-bold leading-tight">{title}</h1>
        <p className="mb-5 mt-2 text-body leading-relaxed text-sub">{lead}</p>
        {children}
      </div>
      <div className="flex flex-col gap-1">{footer}</div>
    </>
  )
}
