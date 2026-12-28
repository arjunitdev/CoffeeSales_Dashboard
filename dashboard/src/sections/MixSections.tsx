import { useMemo } from 'react'
import type { Row } from '../lib/types.ts'
import { useTheme } from '../lib/theme.tsx'
import { Chart } from '../components/Chart.tsx'
import { ChartCard, Empty } from '../components/ChartCard.tsx'
import { Section } from '../components/Section.tsx'
import { BAR_MAX, RADIUS_UP, categoryAxis, legend, tipHead, tipRow, tooltip, valueAxis } from '../lib/chartKit.ts'
import { COFFEES, ROASTS, SIZES, groupSummary, pricePer100g, summarize } from '../lib/metrics.ts'
import { pct, sizeLabel, usd0, usd2, usdCompact } from '../lib/format.ts'
import { inkOn } from '../lib/tokens.ts'
import type { ChartOption } from '../lib/echarts.ts'

const pctAxis = (v: number) => `${Math.round(v * 100)}%`

/** Sequential colour for a magnitude, interpolated along the ramp exactly as the visualMap does. */
function shade(v: number, max: number, ramp: string[]) {
  const x = max ? Math.max(0, Math.min(1, v / max)) * (ramp.length - 1) : 0
  const i = Math.min(ramp.length - 2, Math.floor(x))
  const f = x - i
  const a = parseInt(ramp[i].slice(1), 16)
  const b = parseInt(ramp[i + 1].slice(1), 16)
  const mix = (sh: number) => Math.round(((a >> sh) & 255) * (1 - f) + ((b >> sh) & 255) * f)
  return `#${((1 << 24) | (mix(16) << 16) | (mix(8) << 8) | mix(0)).toString(16).slice(1)}`
}

// ---------------------------------------------------------------- bean economics + heatmap
export function BeanSection({ rows }: { rows: Row[] }) {
  const { tokens: t } = useTheme()

  const eco = useMemo(() => {
    const tot = summarize(rows)
    const g = groupSummary(rows, (r) => r.coffee)
    const items = COFFEES.filter((c) => g.has(c)).map((c) => {
      const s = g.get(c)!
      return { name: c, sales: s.sales, profit: s.profit, margin: s.margin, salesShare: s.sales / tot.sales, profitShare: s.profit / tot.profit }
    })
    return { tot, items }
  }, [rows])

  const ecoOption = useMemo<ChartOption>(() => {
    const names = eco.items.map((i) => i.name)
    const margins = new Map<string, number>(eco.items.map((i) => [i.name, i.margin]))
    const series = [
      { name: 'Share of sales', key: 'salesShare' as const, color: t.series[0] },
      { name: 'Share of profit', key: 'profitShare' as const, color: t.series[1] },
    ]
    return {
      grid: { left: 4, right: 8, top: 36, bottom: 46 },
      legend: legend(t),
      tooltip: tooltip(t, {
        trigger: 'axis',
        axisPointer: { type: 'shadow', shadowStyle: { color: t.ink, opacity: 0.04 } },
        formatter: (ps: { dataIndex: number }[]) => {
          const it = eco.items[ps[0].dataIndex]
          return (
            tipHead(t, `${it.name} · ${pct(it.margin)} margin`) +
            tipRow(t, t.series[0], pct(it.salesShare), `of sales (${usd0(it.sales)})`) +
            tipRow(t, t.series[1], pct(it.profitShare), `of profit (${usd0(it.profit)})`)
          )
        },
      }),
      xAxis: categoryAxis(t, names, {
        axisLabel: {
          interval: 0,
          formatter: (v: string) => `{n|${v}}\n{m|${pct(margins.get(v) ?? 0, 0)} margin}`,
          rich: { n: { color: t.ink, fontSize: 12, fontWeight: 500, lineHeight: 18 }, m: { color: t.ink2, fontSize: 11, lineHeight: 15 } },
        },
      }),
      yAxis: valueAxis(t, pctAxis, { max: (v: { max: number }) => Math.min(1, Math.ceil((v.max + 0.04) * 10) / 10) }),
      series: series.map((s) => ({
        name: s.name,
        type: 'bar',
        barMaxWidth: BAR_MAX,
        barGap: '12%',
        itemStyle: { color: s.color, borderRadius: RADIUS_UP },
        label: { show: true, position: 'top', color: t.ink2, fontSize: 11, formatter: (p: { value: number }) => pct(p.value, 0) },
        data: eco.items.map((i) => i[s.key]),
      })),
    }
  }, [eco, t])

  const ecoTitle = useMemo(() => {
    if (eco.items.length < 2) {
      const i = eco.items[0]
      return i ? `${i.name} earns a ${pct(i.margin)} margin on every bag` : 'No orders match these filters'
    }
    const hi = eco.items.reduce((a, b) => (b.margin > a.margin ? b : a))
    const lo = eco.items.reduce((a, b) => (b.margin < a.margin ? b : a))
    return `${hi.name} is ${pct(hi.salesShare)} of sales but ${pct(hi.profitShare)} of profit; ${lo.name} is ${pct(lo.salesShare)} of sales, ${pct(lo.profitShare)} of profit`
  }, [eco])

  // Heatmap: coffee × roast sales, one-hue sequential (blue 100 -> 700).
  const heat = useMemo(() => {
    const g = groupSummary(rows, (r) => `${r.coffee}|${r.roast}`)
    const cells = COFFEES.flatMap((c, yi) =>
      ROASTS.map((r, xi) => ({ coffee: c, roast: r, xi, yi, sales: g.get(`${c}|${r}`)?.sales ?? null })),
    )
    const max = Math.max(0, ...cells.map((c) => c.sales ?? 0))
    const byRoast = groupSummary(rows, (r) => r.roast)
    const roastMargins = ROASTS.filter((r) => byRoast.has(r)).map((r) => byRoast.get(r)!.margin)
    const top = cells.reduce<(typeof cells)[number] | null>((a, b) => ((b.sales ?? -1) > (a?.sales ?? -1) ? b : a), null)
    return { cells, max, roastMargins, top }
  }, [rows])

  const ramp = t.seq

  const heatOption = useMemo<ChartOption>(() => {
    return {
      grid: { left: 4, right: 4, top: 22, bottom: 4 },
      tooltip: tooltip(t, {
        trigger: 'item',
        formatter: (p: { data: { value: [number, number, number]; c: string; r: string } }) =>
          tipHead(t, `${p.data.c} · ${p.data.r} roast`) + tipRow(t, shade(p.data.value[2], heat.max, t.seq), usd2(p.data.value[2]), 'sales'),
      }),
      xAxis: categoryAxis(t, [...ROASTS], {
        position: 'top',
        axisLine: { show: false },
        splitArea: { show: false },
        axisLabel: { color: t.ink2, fontSize: 11 },
      }),
      yAxis: categoryAxis(t, [...COFFEES], {
        inverse: true,
        axisLine: { show: false },
        axisLabel: { color: t.ink, fontSize: 12 },
      }),
      visualMap: { show: false, type: 'continuous', min: 0, max: heat.max || 1, dimension: 2, inRange: { color: t.seq } },
      series: [
        {
          type: 'heatmap',
          itemStyle: { borderColor: t.surface, borderWidth: 3, borderRadius: 6 },
          emphasis: { itemStyle: { borderColor: t.ink, borderWidth: 1.5 } },
          label: { show: true, fontSize: 12, fontWeight: 600 },
          data: heat.cells
            .filter((c) => c.sales !== null)
            .map((c) => {
              const fill = shade(c.sales!, heat.max, t.seq)
              return {
                value: [c.xi, c.yi, c.sales],
                c: c.coffee,
                r: c.roast,
                label: { color: inkOn(fill), formatter: usdCompact(c.sales!) },
              }
            }),
        },
      ],
    }
  }, [heat, t])

  const empty = rows.length === 0
  const rm = heat.roastMargins
  return (
    <Section id="beans" eyebrow="Product economics" title="Bean type sets the margin; roast only sets volume">
      <ChartCard
        className="lg:col-span-7"
        title={ecoTitle}
        subtitle="Share of sales vs share of profit by coffee, % of the filtered total · margin under each name (fixed per bean in the price list)"
        table={{
          columns: ['Coffee', 'Sales', 'Profit', 'Margin', 'Share of sales', 'Share of profit'],
          numeric: [1, 2, 3, 4, 5],
          rows: eco.items.map((i) => [i.name, usd2(i.sales), usd2(i.profit), pct(i.margin), pct(i.salesShare), pct(i.profitShare)]),
        }}
      >
        {empty ? <Empty height={300} /> : <Chart option={ecoOption} height={300} label="Grouped bar chart of each coffee's share of sales and share of profit" />}
      </ChartCard>
      <ChartCard
        className="lg:col-span-5"
        title={
          heat.top?.sales
            ? `${heat.top.coffee} ${heat.top.roast} is the biggest cell at ${usd0(heat.top.sales)}; ${
                pct(Math.min(...rm)) === pct(Math.max(...rm))
                  ? `roast doesn’t change the margin (${pct(rm[0])})`
                  : `roast margins span only ${pct(Math.min(...rm))}–${pct(Math.max(...rm))}`
              }`
            : 'No orders match these filters'
        }
        subtitle="Sales by coffee × roast, $ · darker = more sales"
        table={{
          columns: ['Coffee', ...ROASTS],
          numeric: [1, 2, 3],
          rows: COFFEES.map((c) => [c, ...ROASTS.map((r) => {
            const v = heat.cells.find((x) => x.coffee === c && x.roast === r)?.sales
            return v == null ? '–' : usd2(v)
          })]),
        }}
        note={
          !empty && (
          <span className="flex items-center gap-2">
            <span>{usd0(0)}</span>
            <span
              className="h-2 w-28 rounded-full"
              style={{ background: `linear-gradient(90deg, ${ramp.join(',')})` }}
              aria-hidden
            />
            <span>{usd0(heat.max)}</span>
            <span className="ml-1">sales per cell</span>
          </span>
          )
        }
      >
        {empty ? <Empty height={268} /> : <Chart option={heatOption} height={268} label="Heatmap of sales by coffee type and roast" />}
      </ChartCard>
    </Section>
  )
}

// ---------------------------------------------------------------- size mix + bulk price curve
export function SizeSection({ rows }: { rows: Row[] }) {
  const { tokens: t } = useTheme()

  const mix = useMemo(() => {
    const tot = summarize(rows)
    const g = groupSummary(rows, (r) => r.sizeKg)
    return SIZES.filter((s) => g.has(s)).map((s) => {
      const x = g.get(s)!
      return { size: s, sales: x.sales, qty: x.qty, margin: x.margin, salesShare: x.sales / tot.sales, bagShare: x.qty / tot.qty }
    })
  }, [rows])

  const price = useMemo(() => pricePer100g(rows), [rows])

  const mixOption = useMemo<ChartOption>(() => {
    const series = [
      { name: 'Share of sales', key: 'salesShare' as const, color: t.series[0] },
      { name: 'Share of bags sold', key: 'bagShare' as const, color: t.series[2] },
    ]
    return {
      grid: { left: 4, right: 8, top: 36, bottom: 28 },
      legend: legend(t),
      tooltip: tooltip(t, {
        trigger: 'axis',
        axisPointer: { type: 'shadow', shadowStyle: { color: t.ink, opacity: 0.04 } },
        formatter: (ps: { dataIndex: number }[]) => {
          const m = mix[ps[0].dataIndex]
          return (
            tipHead(t, `${sizeLabel(m.size)} bags · ${pct(m.margin)} margin`) +
            tipRow(t, t.series[0], pct(m.salesShare), `of sales (${usd0(m.sales)})`) +
            tipRow(t, t.series[2], pct(m.bagShare), `of bags (${m.qty.toLocaleString('en-US')})`)
          )
        },
      }),
      xAxis: categoryAxis(t, mix.map((m) => sizeLabel(m.size)), { axisLabel: { color: t.ink, fontSize: 12, fontWeight: 500 } }),
      yAxis: valueAxis(t, pctAxis, { max: (v: { max: number }) => Math.min(1, Math.ceil((v.max + 0.04) * 10) / 10) }),
      series: series.map((s) => ({
        name: s.name,
        type: 'bar',
        barMaxWidth: BAR_MAX,
        barGap: '12%',
        itemStyle: { color: s.color, borderRadius: RADIUS_UP },
        label: { show: true, position: 'top', color: t.ink2, fontSize: 11, formatter: (p: { value: number }) => pct(p.value, 0) },
        data: mix.map((m) => m[s.key]),
      })),
    }
  }, [mix, t])

  const priceOption = useMemo<ChartOption>(() => {
    const blue = t.series[0]
    return {
      grid: { left: 4, right: 24, top: 24, bottom: 28 },
      tooltip: tooltip(t, {
        trigger: 'axis',
        axisPointer: { type: 'line', lineStyle: { color: t.axis, width: 1 } },
        formatter: (ps: { dataIndex: number }[]) => {
          const p = price[ps[0].dataIndex]
          return tipHead(t, `${sizeLabel(p.size)} bag`) + tipRow(t, blue, usd2(p.price), `per 100 g (avg of ${p.products} products)`)
        },
      }),
      xAxis: categoryAxis(t, price.map((p) => sizeLabel(p.size)), { boundaryGap: true, axisLabel: { color: t.ink, fontSize: 12, fontWeight: 500 } }),
      yAxis: valueAxis(t, (v) => `$${v.toFixed(2)}`, { min: 0 }),
      series: [
        {
          type: 'line',
          data: price.map((p) => p.price),
          symbol: 'circle',
          symbolSize: 9,
          lineStyle: { width: 2, color: blue },
          itemStyle: { color: blue, borderColor: t.surface, borderWidth: 2 },
          areaStyle: { color: blue, opacity: 0.08 },
          label: { show: true, position: 'top', color: t.ink, fontSize: 11, fontWeight: 600, formatter: (p: { value: number }) => usd2(p.value) },
        },
      ],
    }
  }, [price, t])

  const big = mix.find((m) => m.size === 2.5)
  const first = price[0]
  const last = price[price.length - 1]
  const drop = first && last && first !== last ? 1 - last.price / first.price : null
  return (
    <Section id="size" eyebrow="Bag size" title="Big bags carry the revenue, at the lowest price per gram">
      <ChartCard
        className="lg:col-span-7"
        title={
          !mix.length
            ? 'No orders match these filters'
            : mix.length === 1
              ? `Only ${sizeLabel(mix[0].size)} bags in this slice: ${usd0(mix[0].sales)} from ${mix[0].qty.toLocaleString('en-US')} bags`
              : big
                ? `2.5 kg bags bring ${pct(big.salesShare)} of sales from ${pct(big.bagShare)} of bags sold`
                : 'Share of sales vs share of bags by size'
        }
        subtitle="Share of sales vs share of bags sold by bag size, % of the filtered total · margin is ~10% at every size"
        table={{
          columns: ['Size', 'Sales', 'Bags', 'Share of sales', 'Share of bags', 'Margin'],
          numeric: [1, 2, 3, 4, 5],
          rows: mix.map((m) => [sizeLabel(m.size), usd2(m.sales), m.qty.toLocaleString('en-US'), pct(m.salesShare), pct(m.bagShare), pct(m.margin)]),
        }}
      >
        {mix.length ? <Chart option={mixOption} height={280} label="Grouped bar chart of share of sales and share of bags by bag size" /> : <Empty height={280} />}
      </ChartCard>
      <ChartCard
        className="lg:col-span-5"
        title={drop !== null ? `Price per 100 g falls ${pct(drop, 0)} from ${sizeLabel(first.size)} to ${sizeLabel(last.size)}` : 'Price per 100 g by bag size'}
        subtitle="Average catalogue price per 100 g, $ · one value per product (coffee × roast) in each size"
        table={{
          columns: ['Size', 'Price per 100 g', 'Products'],
          numeric: [1, 2],
          rows: price.map((p) => [sizeLabel(p.size), usd2(p.price), p.products]),
        }}
      >
        {price.length ? <Chart option={priceOption} height={280} label="Line chart of average price per 100 grams by bag size" /> : <Empty height={280} />}
      </ChartCard>
    </Section>
  )
}

