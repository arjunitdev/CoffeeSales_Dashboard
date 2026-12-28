import { useMemo } from 'react'
import type { Dataset, Row } from '../lib/types.ts'
import { useTheme } from '../lib/theme.tsx'
import { Chart } from '../components/Chart.tsx'
import { ChartCard } from '../components/ChartCard.tsx'
import { Section } from '../components/Section.tsx'
import { RADIUS_RIGHT, categoryAxis, legend, tipHead, tipRow, tooltip, valueAxis } from '../lib/chartKit.ts'
import { hasDimFilter, monthly, periodMonths, PERIOD_LABEL, type Filters } from '../lib/metrics.ts'
import { monthLabel, pct, pValue, usd0, usd2, usdAxis } from '../lib/format.ts'
import type { ChartOption } from '../lib/echarts.ts'

/** Inclusive list of YYYY-MM between two months. */
function monthRange(from: string, to: string) {
  const out: string[] = []
  let [y, m] = from.split('-').map(Number)
  for (;;) {
    const k = `${y}-${String(m).padStart(2, '0')}`
    out.push(k)
    if (k === to) return out
    if (++m > 12) {
      m = 1
      y++
    }
  }
}

const shortModel = (n: string) => (n.includes(' / ') ? n.split(' / ')[1] : n)

export function ForecastSection({ data, rows, filters }: { data: Dataset; rows: Row[]; filters: Filters }) {
  const { tokens: t } = useTheme()
  const { forecast: fc, tests } = data

  const model = useMemo(() => {
    const months = monthRange(fc.series[0].month, fc.series[fc.series.length - 1].month)
    const byMonth = new Map(fc.series.map((p) => [p.month, p]))
    const pts = months.map((m) => byMonth.get(m))
    const actuals = fc.series.filter((p) => p.actual !== null).map((p) => p.actual as number)
    const avg = actuals.reduce((s, v) => s + v, 0) / actuals.length
    const missing = months.filter((m) => !byMonth.has(m)) // the partial month (2022-08)
    const first = fc.series.find((p) => p.forecast !== null)!
    return { months, pts, avg, missing, first }
  }, [fc])

  // Overlay of the filtered slice (complete months only), shown when a non-date filter is on.
  const overlay = useMemo(() => {
    if (!hasDimFilter(filters)) return null
    const ms = periodMonths('all', data.coffee.lastDate)
    const sums = monthly(rows, ms)
    const vals = new Map(ms.map((m, i) => [m, sums[i].sales]))
    return model.months.map((m) => vals.get(m) ?? null)
  }, [filters, rows, model.months, data.coffee.lastDate])

  const option = useMemo<ChartOption>(() => {
    const blue = t.series[0]
    const { months, pts, missing, first } = model
    const lo = pts.map((p) => p?.lo ?? null)
    const span = pts.map((p) => (p?.hi != null && p.lo != null ? p.hi - p.lo : null))
    const periodArea =
      filters.period !== 'all'
        ? [
            [
              { xAxis: `${filters.period}-01`, itemStyle: { color: t.ink, opacity: 0.045 }, label: { show: true, position: 'insideTop', color: t.ink2, fontSize: 11, formatter: `Selected: ${PERIOD_LABEL[filters.period]}` } },
              { xAxis: filters.period === '2022' ? '2022-07' : `${filters.period}-12` },
            ],
          ]
        : []
    const partialArea = missing.map((m) => [
      { xAxis: m, itemStyle: { color: t.ink2, opacity: 0.08 }, label: { show: true, position: 'insideTop', color: t.ink2, fontSize: 10, formatter: 'Aug ’22\npartial' } },
      { xAxis: m },
    ])
    const base = {
      grid: { left: 8, right: 76, top: 40, bottom: 26 },
      legend: legend(t, {
        data: [
          { name: 'Actual', icon: 'path://M0,3h12v2H0z', itemStyle: { borderWidth: 0 } },
          { name: 'Forecast', icon: 'path://M0,3h4v2H0zM8,3h4v2H8z', itemStyle: { borderWidth: 0 } },
          { name: '80% interval', icon: 'roundRect', itemStyle: { borderWidth: 0 } },
          ...(overlay ? [{ name: 'Current filter', icon: 'path://M0,3h12v2H0z', itemStyle: { borderWidth: 0 } }] : []),
        ],
      }),
      tooltip: tooltip(t, {
        trigger: 'axis',
        axisPointer: { type: 'line', lineStyle: { color: t.axis, width: 1 } },
        formatter: (ps: { dataIndex: number }[]) => {
          const i = ps[0]?.dataIndex ?? 0
          const p = pts[i]
          let h = tipHead(t, monthLabel(months[i]))
          if (!p) return h + `<div style="color:${t.ink2}">Partial month (data to Aug 19), excluded</div>`
          if (p.actual != null) h += tipRow(t, blue, usd2(p.actual), 'Actual')
          if (p.forecast != null) {
            h += tipRow(t, blue, usd0(p.forecast), 'Forecast', true)
            h += tipRow(t, t.series[0] + '55', `${usd0(p.lo!)}–${usd0(p.hi!)}`, '80% interval')
          }
          if (overlay && overlay[i] != null) h += tipRow(t, t.series[1], usd2(overlay[i]!), 'Current filter')
          return h
        },
      }),
      xAxis: categoryAxis(t, months, {
        boundaryGap: false,
        axisLabel: {
          color: t.ink2,
          fontSize: 11,
          interval: (_: number, v: string) => v.endsWith('-01'),
          formatter: (v: string) => v.slice(0, 4),
        },
      }),
      yAxis: valueAxis(t, usdAxis, { min: 0 }),
      series: [
        {
          name: 'band-base',
          type: 'line',
          data: lo,
          stack: 'band',
          symbol: 'none',
          lineStyle: { opacity: 0 },
          silent: true,
          tooltip: { show: false },
        },
        {
          name: '80% interval',
          type: 'line',
          data: span,
          stack: 'band',
          symbol: 'none',
          lineStyle: { opacity: 0 },
          areaStyle: { color: blue, opacity: 0.14 },
          itemStyle: { color: blue + '33' },
          silent: true,
        },
        {
          name: 'Actual',
          type: 'line',
          data: pts.map((p) => p?.actual ?? null),
          symbol: 'circle',
          symbolSize: 6,
          showSymbol: false,
          lineStyle: { width: 2, color: blue, cap: 'round', join: 'round' },
          itemStyle: { color: blue, borderColor: t.surface, borderWidth: 2 },
          emphasis: { focus: 'none' },
          markArea: { silent: true, data: [...partialArea, ...periodArea] },
          markLine: {
            silent: true,
            symbol: 'none',
            lineStyle: { color: t.ink2, width: 1.5, type: [6, 4] },
            label: { color: t.ink2, fontSize: 11, formatter: `Avg ${usd0(model.avg)}`, position: 'insideStartTop' },
            data: [{ yAxis: model.avg }],
          },
        },
        {
          name: 'Forecast',
          type: 'line',
          data: pts.map((p) => p?.forecast ?? null),
          symbol: 'none',
          lineStyle: { width: 2, color: blue, type: [6, 4] },
          itemStyle: { color: blue },
          endLabel: { show: true, color: t.ink, fontSize: 11, fontWeight: 600, formatter: () => `${usd0(first.forecast!)}/mo` },
        },
        ...(overlay
          ? [
              {
                name: 'Current filter',
                type: 'line',
                data: overlay,
                symbol: 'none',
                lineStyle: { width: 2, color: t.series[1] },
                itemStyle: { color: t.series[1] },
              },
            ]
          : []),
      ],
    }
    // Narrow screens: the legend wraps to two lines, so give it room.
    return { baseOption: base, media: [{ query: { maxWidth: 560 }, option: { grid: { top: 64, right: 70 } } }] }
  }, [t, model, overlay, filters.period])

  const leaderboard = useMemo<ChartOption>(() => {
    const cands = [...fc.backtest.candidates].sort((a, b) => b.mape - a.mape) // worst at bottom of list -> best on top in a y category axis
    return {
      grid: { left: 4, right: 52, top: 4, bottom: 26 },
      tooltip: tooltip(t, {
        trigger: 'item',
        formatter: (p: { name: string; value: number }) =>
          tipRow(t, p.name === fc.method ? t.series[0] : t.deemph, `${p.value.toFixed(1)}% MAPE`, p.name),
      }),
      xAxis: valueAxis(t, (v) => `${v}%`, { min: 0, max: (v: { max: number }) => Math.ceil(v.max / 25) * 25, interval: 25 }),
      yAxis: categoryAxis(t, cands.map((c) => c.name), {
        axisLabel: { color: t.ink2, fontSize: 11, formatter: shortModel, width: 130, overflow: 'truncate' },
      }),
      series: [
        {
          type: 'bar',
          barMaxWidth: 14,
          data: cands.map((c) => ({
            value: c.mape,
            itemStyle: {
              color: c.name === fc.method ? t.series[0] : c.name === fc.backtest.baseline ? t.ink2 : t.deemph,
              borderRadius: RADIUS_RIGHT,
            },
          })),
          label: { show: true, position: 'right', color: t.ink2, fontSize: 11, formatter: (p: { value: number }) => `${p.value.toFixed(1)}%` },
        },
      ],
    }
  }, [t, fc])

  const winner = fc.backtest.candidates[0]
  const hw = fc.backtest.candidates.find((c) => c.name.includes('Holt-Winters'))
  const testPeriod = fc.backtest.test_period.split('..').map(monthLabel).join('–')

  return (
    <Section id="forecast" eyebrow="Trend & forecast" title="Monthly sales and the next six months">
      <ChartCard
        className="lg:col-span-8"
        title={`Sales hover around ${usd0(model.avg)} a month with no trend; the best forecast is a flat ${usd0(model.first.forecast!)}`}
        subtitle={
          <>
            Monthly sales, $ · Trend {usd2(tests.trend.slope_per_month)}/month ({pValue(tests.trend.p_value)}) and seasonality (Kruskal–Wallis{' '}
            {pValue(tests.seasonality.p_value)}): no significant trend or seasonality.
            <br />
            <span className="text-ink">
              Forecast — {fc.method}, backtest MAPE {pct(fc.backtest.value / 100)} vs {pct(fc.backtest.baseline_value / 100)} for {fc.backtest.baseline}
            </span>
            , 80% interval {usd0(model.first.lo!)}–{usd0(model.first.hi!)}.
          </>
        }
        note={
          <>
            Forecast is for the whole business; filters don’t apply{overlay ? ' (the orange line is the filtered slice)' : ''}. Aug 2022 is partial (data
            to Aug 19) and is left out of history and forecast. Interval: 10th–90th percentile of one-step backtest errors.
          </>
        }
        table={{
          columns: ['Month', 'Actual', 'Forecast', '80% low', '80% high', ...(overlay ? ['Current filter'] : [])],
          numeric: [1, 2, 3, 4, 5],
          rows: model.months.map((m, i) => {
            const p = model.pts[i]
            return [
              monthLabel(m),
              p?.actual != null ? usd2(p.actual) : p ? '' : 'partial, excluded',
              p?.forecast != null ? usd0(p.forecast) : '',
              p?.lo != null ? usd0(p.lo) : '',
              p?.hi != null ? usd0(p.hi) : '',
              ...(overlay ? [overlay[i] != null ? usd2(overlay[i]!) : ''] : []),
            ]
          }),
        }}
      >
        <Chart option={option} height={340} label="Line chart of monthly sales from January 2019 to July 2022 with a flat six-month forecast and 80% interval" />
      </ChartCard>
      <ChartCard
        className="lg:col-span-4"
        title={`A plain ${winner.name} beat ${fc.backtest.candidates.length - 1} other models${hw ? `; seasonal Holt-Winters missed by ${pct(hw.mape / 100)}` : ''}`}
        subtitle={`Mean absolute % error on the ${testPeriod} holdout · lower is better · grey bar: ${fc.backtest.baseline} baseline`}
        note="With ~22 order lines a month, the top models are effectively tied: the honest message is “flat, about $1k a month, wide band”."
        table={{
          columns: ['Model', 'MAPE'],
          numeric: [1],
          rows: fc.backtest.candidates.map((c) => [c.name, `${c.mape.toFixed(1)}%`]),
        }}
      >
        <Chart option={leaderboard} height={340} label="Bar chart of backtest error for eleven forecasting models" />
      </ChartCard>
    </Section>
  )
}

