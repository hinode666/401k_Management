import { z } from 'zod'
import { compareYm, diffMonths } from './month'

const ymSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, '年月の形式が正しくありません')

const yenSchema = z.number().int('整数で入力してください').min(0, '0円以上で入力してください')

export const recordSchema = z.object({
  ym: ymSchema,
  invested: yenSchema,
  value: yenSchema,
})

export const goalSchema = z.object({
  amount: z.number().int().positive('目標額は0円より大きくしてください'),
  ym: ymSchema,
})

export const segmentSchema = z
  .object({
    startYm: ymSchema,
    startValue: z.number().int().positive('開始額は0円より大きくしてください'),
    targetYm: ymSchema,
    targetAmount: z.number().int().positive('目標額は0円より大きくしてください'),
  })
  .refine((s) => diffMonths(s.startYm, s.targetYm) > 0, {
    message: '目標時期は開始月より後にしてください',
    path: ['targetYm'],
  })

export const CURRENT_VERSION = 1 as const

export const appDataSchema = z
  .object({
    version: z.literal(CURRENT_VERSION),
    records: z.array(recordSchema),
    goal: goalSchema,
    segments: z.array(segmentSchema).min(1, '区間が1件以上必要です'),
  })
  .superRefine((data, ctx) => {
    const yms = data.records.map((r) => r.ym)
    if (new Set(yms).size !== yms.length) {
      ctx.addIssue({ code: 'custom', message: '同じ月の記録が重複しています', path: ['records'] })
    }
    for (let i = 1; i < data.segments.length; i++) {
      const prev = data.segments[i - 1]!
      const cur = data.segments[i]!
      if (compareYm(prev.startYm, cur.startYm) >= 0) {
        ctx.addIssue({
          code: 'custom',
          message: '区間は開始月の昇順で、重複しないようにしてください',
          path: ['segments', i, 'startYm'],
        })
      }
    }
    const last = data.segments[data.segments.length - 1]
    if (last && (last.targetAmount !== data.goal.amount || last.targetYm !== data.goal.ym)) {
      ctx.addIssue({
        code: 'custom',
        message: '目標が最後の区間と一致していません',
        path: ['goal'],
      })
    }
  })

export type MonthlyRecord = z.infer<typeof recordSchema>
export type Goal = z.infer<typeof goalSchema>
export type Segment = z.infer<typeof segmentSchema>
export type AppData = z.infer<typeof appDataSchema>
