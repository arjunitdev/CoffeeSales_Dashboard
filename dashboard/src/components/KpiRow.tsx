import { useMemo, useState } from 'react'
import clsx from 'clsx'
import type { Row } from '../lib/types.ts'
import { comparison, monthly, periodMonths, summarize, type Filters, type Summary } from '../lib/metrics.ts'
import { int, monthLabel, pct, pctSigned, ppSigned, usd0, usd2, usdCompact } from '../lib/format.ts'

interface KpiDef {
  key: keyof Summary
  label: string
  fmt: (v: number) => string
  full: (v: number) => string
  /** margin is compared in percentage points, the rest as % change */
  points?: boolean
}

const KPIS: KpiDef[] = [
  { key: 'sales', label: 'Sales', fmt: usdCompact, full: usd2 },
  { key: 'profit', label: 'Profit', fmt: usdCompact, full: usd2 },
  { key: 'margin', label: 'Margin', fmt: (v) => pct(v), full: (v) => pct(v, 2), points: true },
  { key: 'orders', label: 'Orders', fmt: int, full: int },
  { key: 'qty', label: 'Bags sold', fmt: int, full: int },
  { key: 'kg', label: 'Kilograms sold', fmt: (v) => `${int(v)} kg`, full: (v) => `${v.toFixed(1)} kg` },
  { key: 'aov', label: 'Avg order value', fmt: usd2, full: usd2 },
]

interface Props {
  rows: Row[] // fully filtered
  rowsAllDates: Row[] // filtered except the date range
  filters: Filters
  lastDate: string
}

export function KpiRow({ rows, rowsAllDates, filters, lastDate }: Props) {
  const cur = useMemo(() => summarize(rows), [rows])
  const cmp = useMemo(() => comparison(rowsAllDates, filters.period), [rowsAllDates, filters.period])

  // Sparkline window: the selected period in the accent, its comparison base in grey.
  const spark = useMemo(() => {
    const p = filters.period
    const months =
      p === 'all'
        ? periodMonths('all', lastDate)
        : p === '2019'
          ? periodMonths('2019', lastDate)
          : [...periodMonths(String(Number(p) - 1) as Filters['period'], lastDate), ...periodMonths(p, lastDate)]
    const hiFrom = p === 'all' ? '2022' : p
    return { months, data: monthly(rowsAllDates, months), hiFrom }
  }, [rowsAllDates, filters.period, lastDate])

  const [hero, ...rest] = KPIS
  return (
    <section aria-label="Key metrics" className="grid grid-cols-1 gap-3 lg:grid-cols-12">
      <Tile def={hero} cur={cur} cmp={cmp} spark={spark} hero className="lg:col-span-4" period={filters.period} />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:col-span-8">
        {rest.map((k) => (
          <Tile key={k.key} def={k} cur={cur} cmp={cmp} spark={spark} period={filters.period} />
        ))}
      </div>
    </section>
  )
}

function Tile({
  def,
  cur,
  cmp,
  spark,
  hero,
  className,
  period,
}: {
  def: KpiDef
  cur: Summary
  cmp: ReturnType<typeof comparison>
  spark: { months: string[]; data: Summary[]; hiFrom: string }
  hero?: boolean
  className?: string
  period: Filters['period']
}) {
  const v = cur[def.key]
  let delta: { text: string; up: boolean; flat: boolean } | null = null
  if (cmp && cmp.previous[def.key]) {
    const a = cmp.current[def.key]
    const b = cmp.previous[def.key]
    const d = def.points ? a - b : a / b - 1
    delta = { text: def.points ? ppSigned(d) : pctSigned(d), up: d > 0, flat: Math.abs(d) < 0.0005 }
  }
  const values = spark.data.map((s) => s[def.key])
  return (
    <div className={clsx('card relative flex flex-col justify-between overflow-hidden p-4', hero && 'lg:p-5', className)}>
      <div className="flex items-start justify-between gap-2">
        <div className="text-[13px] font-medium text-ink-2">
          {def.label}
          {period === '2022' && <span className="ml-1 text-[11px] font-normal">(YTD to Aug 19)</span>}
        </div>
      </div>
      <div
        className={clsx('mt-1 font-semibold tracking-[-0.025em] text-ink', hero ? 'text-[52px] leading-[1.05]' : 'text-[26px] leading-tight')}
        title={def.full(v)}
      >
        {def.fmt(v)}
      </div>
      <div className="mt-1 min-h-[18px] text-xs text-ink-2">
        {delta ? (
          <span title={cmp?.label}>
            <span
              className={clsx('mr-1 font-semibold', delta.flat ? 'text-ink-2' : delta.up ? 'text-good' : 'text-bad')}
            >
              {delta.flat ? '■' : delta.up ? '▲' : '▼'} {delta.text}
            </span>
            {cmp?.short}
          </span>
        ) : (
          <span>{period === '2019' ? 'First year in the data, no prior year' : '\u00a0'}</span>
        )}
      </div>
      <Sparkline
        months={spark.months}
        values={values}
        hiFrom={spark.hiFrom}
        fmt={def.key === 'margin' ? (x) => pct(x) : def.key === 'sales' || def.key === 'profit' ? usd0 : def.fmt}
        height={hero ? 64 : 30}
        label={`${def.label} by month`}
        area={hero}
      />
    </div>
  )
}

function Sparkline({
  months,
  values,
  hiFrom,
  fmt,
  height,
  label,
  area,
}: {
  months: string[]
  values: number[]
  hiFrom: string
  fmt: (v: number) => string
  height: number
  label: string
  area?: boolean
}) {
  const [hover, setHover] = useState<number | null>(null)
  const W = 300
  const n = values.length
  if (n < 2) return <div style={{ height }} />
  const max = Math.max(...values)
  const min = Math.min(0, ...values)
  const x = (i: number) => (i / (n - 1)) * W
  const y = (v: number) => (max === min ? height / 2 : 2 + (1 - (v - min) / (max - min)) * (height - 4))
  const split = months.findIndex((m) => m >= hiFrom)
  const s = split < 0 ? n : split
  const path = (from: number, to: number) =>
    values
      .slice(from, to)
      .map((v, i) => `${i ? 'L' : 'M'}${x(from + i).toFixed(1)},${y(v).toFixed(1)}`)
      .join('')
  const base = s > 0 ? path(0, Math.min(n, s + 1)) : ''
  const hi = s < n ? path(s, n) : ''
  const areaPath = hi ? `${hi}L${x(n - 1)},${height}L${x(s)},${height}Z` : ''
  return (
    <div className="relative mt-3">
      <svg
        viewBox={`0 0 ${W} ${height}`}
        preserveAspectRatio="none"
        width="100%"
        height={height}
        role="img"
        aria-label={`${label}: ${monthLabel(months[0])} to ${monthLabel(months[n - 1])}, low ${fmt(Math.min(...values))}, high ${fmt(max)}`}
        className="block overflow-visible"
        onPointerLeave={() => setHover(null)}
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect()
          setHover(Math.max(0, Math.min(n - 1, Math.round(((e.clientX - r.left) / r.width) * (n - 1)))))
        }}
      >
        {area && areaPath && <path d={areaPath} fill="var(--accent)" opacity={0.1} />}
        {base && <path d={base} fill="none" stroke="var(--ink-2)" strokeOpacity={0.45} strokeWidth={1.5} vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />}
        {hi && <path d={hi} fill="none" stroke="var(--accent)" strokeWidth={2} vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />}
        {hover !== null && (
          <line x1={x(hover)} x2={x(hover)} y1={0} y2={height} stroke="var(--ink-2)" strokeOpacity={0.5} strokeWidth={1} vectorEffect="non-scaling-stroke" />
        )}
      </svg>
      {hover !== null && (
        <div
          className="pointer-events-none absolute -top-6 z-10 -translate-x-1/2 whitespace-nowrap rounded-md border border-line bg-surface px-1.5 py-0.5 text-[11px] text-ink shadow-sm"
          style={{ left: `${Math.min(88, Math.max(12, (hover / (n - 1)) * 100))}%` }}
        >
          <b className="font-semibold">{fmt(values[hover])}</b> <span className="text-ink-2">{monthLabel(months[hover])}</span>
        </div>
      )}
    </div>
  )
}
