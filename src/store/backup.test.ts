import { describe, expect, it } from 'vitest'
import { createInitialData, reviseGoal, upsertRecord } from '../domain/data'
import type { AppData } from '../domain/schema'
import { backupFileName, parseBackup, serializeBackup, summarizeBackup } from './backup'

function sample(): AppData {
  let d = createInitialData(
    { ym: '2026-03', invested: 900_000, value: 1_000_000 },
    { amount: 5_000_000, ym: '2036-03' },
  )
  d = upsertRecord(d, { ym: '2026-04', invested: 920_000, value: 1_030_000 })
  d = upsertRecord(d, { ym: '2027-04', invested: 1_100_000, value: 1_500_000 })
  return reviseGoal(d, { startYm: '2027-04', targetYm: '2037-04', targetAmount: 6_000_000 })
}

describe('バックアップ', () => {
  it('書き出し → 読み込みで、データが完全に元どおりになる', () => {
    const data = sample()
    const result = parseBackup(serializeBackup(data))
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.data).toEqual(data)
  })

  it('もう一度書き出しても同じ内容（安定している）', () => {
    const data = sample()
    const r = parseBackup(serializeBackup(data))
    expect(r.ok && serializeBackup(r.data)).toBe(serializeBackup(data))
  })

  it('ファイル名は dc-backup-YYYY-MM-DD.json', () => {
    expect(backupFileName(new Date(2026, 10, 27))).toBe('dc-backup-2026-11-27.json')
    expect(backupFileName(new Date(2027, 0, 5))).toBe('dc-backup-2027-01-05.json')
  })

  it('JSON でないものは理由つきで拒否する', () => {
    const r = parseBackup('これはJSONではない')
    expect(r).toMatchObject({ ok: false, reason: 'not-json' })
  })

  it('形式が違う JSON を拒否する', () => {
    expect(parseBackup('{"foo":1}')).toMatchObject({ ok: false, reason: 'not-backup' })
    expect(parseBackup('[1,2]')).toMatchObject({ ok: false, reason: 'not-backup' })
    expect(parseBackup('null')).toMatchObject({ ok: false, reason: 'not-backup' })
  })

  it('バージョンが新しすぎるものを拒否する', () => {
    const newer = JSON.stringify({ ...sample(), version: 2 })
    expect(parseBackup(newer)).toMatchObject({ ok: false, reason: 'too-new' })
  })

  it('内容が壊れているものを拒否する（goal の不一致）', () => {
    const broken = JSON.stringify({ ...sample(), goal: { amount: 1, ym: '2030-01' } })
    expect(parseBackup(broken)).toMatchObject({ ok: false, reason: 'invalid' })
  })

  it('確認用の要約（記録件数・目標）', () => {
    expect(summarizeBackup(sample())).toEqual({ recordCount: 3, goalAmount: 6_000_000, goalYm: '2037-04' })
  })
})
