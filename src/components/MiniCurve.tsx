import { scaleLinear } from 'd3-scale'
import { line } from 'd3-shape'
import { useMemo } from 'react'
import type { ChartData } from '../domain/chartData'
import { formatManInt } from '../domain/format'
import { useElementWidth } from '../hooks/useElementWidth'

const HEIGHT = 132
const PAD = { top: 18, right: 8, bottom: 8, left: 8 }

interface MiniCurveProps {
  chart: ChartData
  /** この月数（x）より前は「過去（当時のカーブのまま固定）」として薄く描く。見直しのプレビュー用 */
  splitAtI?: number | null
  summary: string
}

/**
 * 目標設定・見直しのプレビュー用の小さなグラフ。目標カーブと、これまでの運用額だけを出す。
 * 見直しのときは、過去（固定）と、これから（新しいカーブ）を色分けして、境目の菱形でつなぐ。
 */
export function MiniCurve({ chart, splitAtI = null, summary }: MiniCurveProps) {
  const [wrapRef, width] = useElementWidth<HTMLDivElement>()

  const geo = useMemo(() => {
    const xs = scaleLinear().domain([0, chart.months]).range([PAD.left, width - PAD.right])
    const values = [...chart.records.map((r) => r.value), ...chart.target.map((t) => t.v)]
    const max = Math.max(...values)
    const ys = scaleLinear().domain([0, max * 1.05]).range([HEIGHT - PAD.bottom, PAD.top])
    const path = line<{ i: number; v: number }>().x((d) => xs(d.i)).y((d) => ys(d.v))
    const past = splitAtI === null ? [] : chart.target.filter((t) => t.i <= splitAtI)
    const future = splitAtI === null ? chart.target : chart.target.filter((t) => t.i >= splitAtI)
    const valueLine = line<{ i: number; value: number }>().x((d) => xs(d.i)).y((d) => ys(d.value))(chart.records)
    const splitPoint = splitAtI === null ? undefined : chart.target.find((t) => t.i === splitAtI)
    const marker = splitPoint ? { x: xs(splitPoint.i), y: ys(splitPoint.v) } : null
    return {
      xs,
      ys,
      marker,
      pastPath: past.length > 1 ? path(past) : null,
      futurePath: path(future),
      valueLine: chart.records.length > 1 ? valueLine : null,
    }
  }, [chart, splitAtI, width])

  const last = chart.target[chart.target.length - 1]
  const lastRecord = chart.records[chart.records.length - 1]

  return (
    <div ref={wrapRef} className="w-full">
      <svg role="img" aria-label={summary} width={width} height={HEIGHT} viewBox={`0 0 ${width} ${HEIGHT}`} className="block">
        <line x1={PAD.left} x2={width - PAD.right} y1={HEIGHT - PAD.bottom} y2={HEIGHT - PAD.bottom} className="stroke-line" strokeWidth={1} />
        {geo.valueLine && <path d={geo.valueLine} fill="none" className="stroke-text" strokeOpacity={0.55} strokeWidth={1.5} strokeLinejoin="round" />}
        {geo.pastPath && <path d={geo.pastPath} fill="none" className="stroke-sub" strokeWidth={1.5} strokeDasharray="4 3" />}
        {geo.futurePath && <path d={geo.futurePath} fill="none" className="stroke-accent" strokeWidth={2.25} strokeDasharray="6 4" strokeLinejoin="round" />}
        {geo.marker && (
          <polygon
            points={`${geo.marker.x},${geo.marker.y - 6} ${geo.marker.x + 6},${geo.marker.y} ${geo.marker.x},${geo.marker.y + 6} ${geo.marker.x - 6},${geo.marker.y}`}
            className="fill-surface stroke-sub"
            strokeWidth={1.5}
          />
        )}
        {lastRecord && <circle cx={geo.xs(lastRecord.i)} cy={geo.ys(lastRecord.value)} r={4} className="fill-accent stroke-surface" strokeWidth={2} />}
        {last && (
          <text x={width - PAD.right} y={geo.ys(last.v) - 8} textAnchor="end" className="fill-text text-caption font-medium">
            {formatManInt(last.v)}
          </text>
        )}
      </svg>
    </div>
  )
}
