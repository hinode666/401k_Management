import { motion, useReducedMotion } from 'motion/react'
import { scaleLinear } from 'd3-scale'
import { area, curveStepAfter, line } from 'd3-shape'
import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import type { BandPoint, ChartData, ChartRecord } from '../domain/chartData'
import { formatGap } from '../domain/format'
import { addMonths, formatYmLong, monthOf, yearOf } from '../domain/month'
import { Money } from './Money'

const HEIGHT = 208
const PAD = { top: 12, right: 8, bottom: 26, left: 8 }

/** x 軸の目盛り。5 本前後になるよう間隔を選び、暦の区切り（1月など）にそろえる。 */
function xTicks(chart: ChartData): { i: number; label: string }[] {
  const steps = [1, 3, 6, 12, 24, 60, 120]
  const step = steps.find((s) => chart.months / s <= 5) ?? 120
  const ticks: { i: number; label: string }[] = []
  for (let m = 0; m <= chart.months; m++) {
    const ym = addMonths(chart.startYm, m)
    const y = yearOf(ym)
    const mo = monthOf(ym)
    const aligned = step >= 12 ? mo === 1 && y % (step / 12) === 0 : (mo - 1) % step === 0
    if (!aligned) continue
    ticks.push({ i: m, label: step >= 12 || mo === 1 ? `${y}年` : `${mo}月` })
  }
  return ticks.length > 0 ? ticks : [{ i: 0, label: `${monthOf(chart.startYm)}月` }]
}

const yLabel = (v: number) => `${Math.round(v / 10_000).toLocaleString('ja-JP')}万`

interface TrendChartProps {
  chart: ChartData
  /** role="img" の要約文（例：運用額は目標を3か月連続で上回っています。） */
  summary: string
}

export function TrendChart({ chart, summary }: TrendChartProps) {
  const wrapRef = useRef<HTMLDivElement>(null)
  const svgRef = useRef<SVGSVGElement>(null)
  const dragging = useRef(false)
  const reduce = useReducedMotion()
  const [width, setWidth] = useState(340)
  const [active, setActive] = useState<number | null>(null)
  const [note, setNote] = useState<string | null>(null)

  useEffect(() => {
    const el = wrapRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(([entry]) => {
      if (entry) setWidth(Math.max(200, Math.round(entry.contentRect.width)))
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // 区間マークの説明は数秒で消す
  useEffect(() => {
    if (note === null) return
    const t = setTimeout(() => setNote(null), 4000)
    return () => clearTimeout(t)
  }, [note])

  const geo = useMemo(() => {
    const xs = scaleLinear().domain([0, chart.months]).range([PAD.left, width - PAD.right])
    const values: number[] = [
      ...chart.records.flatMap((r) => [r.value, r.invested]),
      ...chart.target.map((t) => t.v),
    ]
    const min = Math.min(...values)
    const max = Math.max(...values)
    const span = Math.max(max - min, max * 0.05, 1)
    const ys = scaleLinear()
      .domain([Math.max(0, min - span * 0.12), max + span * 0.08])
      .range([HEIGHT - PAD.bottom, PAD.top])
      .nice(4)

    const valueLine = line<ChartRecord>().x((d) => xs(d.i)).y((d) => ys(d.value))(chart.records)
    const investedLine = line<ChartRecord>()
      .curve(curveStepAfter)
      .x((d) => xs(d.i))
      .y((d) => ys(d.invested))(chart.records)
    const targetLine = line<{ i: number; v: number }>().x((d) => xs(d.i)).y((d) => ys(d.v))(chart.target)
    const bandPath = area<BandPoint>().x((d) => xs(d.i)).y0((d) => ys(d.b)).y1((d) => ys(d.a))
    const bands = chart.bands.map((b) => ({ tone: b.tone, d: bandPath(b.points) ?? '' }))

    return { xs, ys, valueLine, investedLine, targetLine, bands, grid: ys.ticks(3), ticks: xTicks(chart) }
  }, [chart, width])

  const { xs, ys } = geo
  const rec = active === null ? null : (chart.records[active] ?? null)

  const pick = (clientX: number) => {
    const rect = svgRef.current?.getBoundingClientRect()
    if (!rect || chart.records.length === 0) return
    const x = (clientX - rect.left) * (width / rect.width)
    const i = xs.invert(x)
    let best = 0
    chart.records.forEach((r, k) => {
      if (Math.abs(r.i - i) < Math.abs(chart.records[best]!.i - i)) best = k
    })
    setActive(best)
  }
  const onDown = (e: PointerEvent<SVGRectElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    dragging.current = true
    setNote(null)
    pick(e.clientX)
  }
  const onMove = (e: PointerEvent<SVGRectElement>) => {
    if (dragging.current || e.pointerType === 'mouse') pick(e.clientX)
  }
  const end = () => {
    dragging.current = false
    setActive(null)
  }

  const targetAt = (i: number) => chart.target.find((t) => t.i === i)?.v

  return (
    <div>
      {/* なぞったときの値。高さを固定して、レイアウトが揺れないようにする */}
      <div className="min-h-[4.25rem] text-label" aria-live="off">
        {rec ? (
          <div>
            <p className="font-semibold">{formatYmLong(rec.ym)}</p>
            <p className="mt-0.5 flex flex-wrap gap-x-3 text-sub">
              <span>
                運用額 <Money yen={rec.value} className="text-text" unitClassName="text-[0.9em]" />
              </span>
              <span>
                投資額 <Money yen={rec.invested} className="text-text" unitClassName="text-[0.9em]" />
              </span>
              {rec.target !== null && (
                <span>
                  目標 <Money yen={rec.target} className="text-text" unitClassName="text-[0.9em]" />
                </span>
              )}
            </p>
            {rec.gap !== null && (
              <p className="mt-0.5 font-semibold">
                差額 <Money yen={rec.gap} signed unitClassName="text-[0.9em]" />
                <span className="ml-2 text-sub">{formatGap(rec.gap).badge}</span>
              </p>
            )}
          </div>
        ) : note ? (
          <p className="font-medium text-text">{note}</p>
        ) : chart.isSingle ? (
          <p className="text-sub">来月から線になります</p>
        ) : (
          <p className="text-sub">グラフをなぞると、月ごとの値を表示します</p>
        )}
      </div>

      <div ref={wrapRef} className="w-full">
        <svg
          ref={svgRef}
          role="img"
          aria-label={summary}
          width={width}
          height={HEIGHT}
          viewBox={`0 0 ${width} ${HEIGHT}`}
          className="block select-none"
          style={{ touchAction: 'pan-y' }}
        >
          {/* グリッド（水平線のみ） */}
          {geo.grid.map((v) => (
            <g key={v}>
              <line x1={PAD.left} x2={width - PAD.right} y1={ys(v)} y2={ys(v)} className="stroke-line" strokeWidth={1} />
              {/* 線と重なっても読めるよう、背景色の縁取りを付ける */}
              <text
                x={PAD.left}
                y={ys(v) - 4}
                className="fill-sub stroke-surface text-caption"
                strokeWidth={3}
                strokeLinejoin="round"
                style={{ paintOrder: 'stroke' }}
              >
                {yLabel(v)}
              </text>
            </g>
          ))}

          {/* x 軸 */}
          {geo.ticks.map((t, k) => {
            const x = xs(t.i)
            const anchor = k === 0 && x < 28 ? 'start' : x > width - 28 ? 'end' : 'middle'
            return (
              <text key={t.i} x={x} y={HEIGHT - 8} textAnchor={anchor} className="fill-sub text-caption">
                {t.label}
              </text>
            )
          })}

          {/* 運用額と目標の間の塗り */}
          {geo.bands.map((b, k) => (
            <path
              key={k}
              d={b.d}
              className={b.tone === 'ahead' ? 'fill-ahead' : 'fill-behind'}
              style={{ fillOpacity: 'var(--fill-opacity)' }}
            />
          ))}

          {/* 投資額（階段状）→ 目標カーブ（破線）→ 運用額（最前面） */}
          {!chart.isSingle && geo.investedLine && (
            <path d={geo.investedLine} fill="none" className="stroke-invested" strokeWidth={1.5} strokeLinejoin="round" />
          )}
          {geo.targetLine && (
            <path
              d={geo.targetLine}
              fill="none"
              className="stroke-goal"
              strokeWidth={1.5}
              strokeDasharray="6 4"
              strokeLinejoin="round"
            />
          )}
          {!chart.isSingle && geo.valueLine &&
            (reduce ? (
              <path d={geo.valueLine} fill="none" className="stroke-accent" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
            ) : (
              <motion.path
                key={`${chart.startYm}-${chart.endYm}`}
                d={geo.valueLine}
                fill="none"
                className="stroke-accent"
                strokeWidth={2.5}
                strokeLinejoin="round"
                strokeLinecap="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.8, ease: 'easeOut' }}
              />
            ))}

          {/* 記録の点：1 件だけのときは大きめの点、それ以外は最新の点だけ強調 */}
          {chart.records.map((r, k) => {
            const latest = k === chart.records.length - 1
            if (!chart.isSingle && !latest) return null
            return <circle key={r.ym} cx={xs(r.i)} cy={ys(r.value)} r={chart.isSingle ? 5 : 4} className="fill-accent stroke-surface" strokeWidth={2} />
          })}

          {/* なぞり操作：縦線と 3 つの点 */}
          {rec && (
            <g pointerEvents="none">
              <line x1={xs(rec.i)} x2={xs(rec.i)} y1={PAD.top} y2={HEIGHT - PAD.bottom} className="stroke-sub" strokeWidth={1} />
              <circle cx={xs(rec.i)} cy={ys(rec.invested)} r={3.5} className="fill-invested stroke-surface" strokeWidth={1.5} />
              {rec.target !== null && (
                <circle cx={xs(rec.i)} cy={ys(rec.target)} r={3.5} className="fill-surface stroke-goal" strokeWidth={1.5} />
              )}
              <circle cx={xs(rec.i)} cy={ys(rec.value)} r={5} className="fill-accent stroke-surface" strokeWidth={2} />
            </g>
          )}

          {/* なぞり操作を受ける面（マークより下に置く） */}
          <rect
            x={0}
            y={0}
            width={width}
            height={HEIGHT - PAD.bottom}
            fill="transparent"
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={end}
            onPointerCancel={end}
            onPointerLeave={(e) => e.pointerType === 'mouse' && end()}
          />

          {/* 区間のマーク（目標を見直した月）。見た目は 10px、押せる範囲は 44px */}
          {chart.markers.map((m) => {
            const cx = xs(m.i)
            const t = targetAt(m.i)
            const cy = t === undefined ? PAD.top + 8 : ys(t)
            const label = `${formatYmLong(m.ym)}に目標を見直し`
            return (
              <g
                key={m.ym}
                role="button"
                tabIndex={0}
                aria-label={label}
                className="cursor-pointer outline-none focus-visible:[&>polygon]:stroke-focus"
                onClick={() => {
                  setActive(null)
                  setNote(label)
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    setNote(label)
                  }
                }}
              >
                <circle cx={cx} cy={cy} r={22} fill="transparent" />
                <polygon
                  points={`${cx},${cy - 6} ${cx + 6},${cy} ${cx},${cy + 6} ${cx - 6},${cy}`}
                  className="fill-surface stroke-sub"
                  strokeWidth={1.5}
                />
              </g>
            )
          })}
        </svg>
      </div>

      {/* 凡例（線の見本つき） */}
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-label text-sub">
        <li className="flex items-center gap-1.5">
          <svg width="22" height="8" aria-hidden="true"><line x1="1" y1="4" x2="21" y2="4" className="stroke-accent" strokeWidth="2.5" strokeLinecap="round" /></svg>
          運用額
        </li>
        <li className="flex items-center gap-1.5">
          <svg width="22" height="8" aria-hidden="true"><line x1="1" y1="4" x2="21" y2="4" className="stroke-invested" strokeWidth="1.5" /></svg>
          投資額
        </li>
        <li className="flex items-center gap-1.5">
          <svg width="22" height="8" aria-hidden="true"><line x1="1" y1="4" x2="21" y2="4" className="stroke-goal" strokeWidth="1.5" strokeDasharray="5 3" /></svg>
          目標カーブ
        </li>
      </ul>
    </div>
  )
}
