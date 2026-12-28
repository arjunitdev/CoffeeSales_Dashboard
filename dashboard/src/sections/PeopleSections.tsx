import { useMemo } from 'react'
import clsx from 'clsx'
import type { Row } from '../lib/types.ts'
import { useTheme } from '../lib/theme.tsx'
import { Chart } from '../components/Chart.tsx'
import { ChartCard, Empty } from '../components/ChartCard.tsx'
import { Section } from '../components/Section.tsx'
import { BAR_MAX, RADIUS_RIGHT, categoryAxis, tipHead, tipRow, tooltip, valueAxis } from '../lib/chartKit.ts'
import { COUNTRIES, YEARS, customers, groupSummary, loyaltyComparison, summarize, type Filters } from '../lib/metrics.ts'
import { int, pct, pValue, usd0, usd2, usdAxis } from '../lib/format.ts'
import type { TestResult } from '../lib/stats.ts'
import type { ChartOption } from '../lib/echarts.ts'

// ---------------------------------------------------------------- country
export function CountrySection({ rows, rowsAllDates, filters }: { rows: Row[]; rowsAllDates: Row[]; filters: Filters }) {
  const { tokens: t } = useTheme()

  const countries = useMemo(() => {
    const tot = summarize(rows)
    const g = groupSummary(rows, (r) => r.country)
    const byYear = groupSummary(rowsAllDates, (r) => `${r.country}|${r.date.slice(0, 4)}`)
    return COUNTRIES.filter((c) => g.has(c)).map((c) => {
      const s = g.get(c)!
      return {
        name: c,
        sales: s.sales,
        share: s.sales / tot.sales,
        customers: s.customers,
        perCustomer: s.sales / s.customers,
        aov: s.aov,
        orders: s.orders,
        ordersByYear: YEARS.map((y) => byYear.get(`${c}|${y}`)?.orders ?? 0),
      }
    })
  }, [rows, rowsAllDates])

  const option = useMemo<ChartOption>(() => {
    const blue = t.series[0]
    const list = [...countries].reverse() // largest on top
    return {
      grid: { left: 4, right: 64, top: 4, bottom: 26 },
      tooltip: tooltip(t, {
        trigger: 'item',
        formatter: (p: { dataIndex: number }) => {
          const c = list[p.dataIndex]
          return (
            tipHead(t, c.name) +
            tipRow(t, blue, usd2(c.sales), `sales · ${pct(c.share)} of total`) +
            tipRow(t, blue, int(c.customers), 'customers') +
            tipRow(t, blue, usd2(c.perCustomer), 'sales per customer')
          )
        },
      }),
      xAxis: valueAxis(t, usdAxis, { splitNumber: 4 }),
      yAxis: categoryAxis(t, list.map((c) => c.name), { axisLabel: { color: t.ink, fontSize: 12 } }),
      series: [
        {
          type: 'bar',
          barMaxWidth: BAR_MAX,
          itemStyle: { color: blue, borderRadius: RADIUS_RIGHT },
          label: { show: true, position: 'right', color: t.ink2, fontSize: 11, formatter: (p: { dataIndex: number }) => pct(list[p.dataIndex].share) },
          data: list.map((c) => c.sales),
        },
      ],
    }
  }, [countries, t])

  const top = countries[0]
  const spc = countries.map((c) => c.perCustomer)
  const uk = countries.find((c) => c.name === 'United Kingdom')
  return (
    <Section id="country" eyebrow="Markets" title="A US business with two small satellites">
      <ChartCard
        className="lg:col-span-6"
        title={
          !top
            ? 'No orders match these filters'
            : countries.length > 1
              ? `${top.name === 'United States' ? 'The US' : top.name} is ${pct(top.share)} of sales; sales per customer range ${usd0(Math.min(...spc))}–${usd0(Math.max(...spc))}`
              : `${top.name}: ${usd0(top.sales)} from ${int(top.customers)} customers`
        }
        subtitle="Sales by country, $ · label: share of filtered sales"
        table={{
          columns: ['Country', 'Sales', 'Share', 'Customers', 'Sales per customer', 'AOV'],
          numeric: [1, 2, 3, 4, 5],
          rows: countries.map((c) => [c.name, usd2(c.sales), pct(c.share), int(c.customers), usd2(c.perCustomer), usd2(c.aov)]),
        }}
      >
        {countries.length ? <Chart option={option} height={220} label="Bar chart of sales by country" /> : <Empty height={220} />}
      </ChartCard>
      <ChartCard
        className="lg:col-span-6"
        title={
          uk
            ? `UK orders went ${uk.ordersByYear.slice(0, 3).join(' → ')} (2019–21), ${uk.ordersByYear[3]} so far in 2022`
            : 'Customers, spend and orders by country'
        }
        subtitle={
          <>
            Customers and spend for the current filters · orders by year ignore the date filter
            {filters.period !== 'all' ? ' (so the trend stays visible)' : ''} · 2022 is YTD to Aug 19
          </>
        }
      >
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-[13px]">
            <caption className="sr-only">Customers, sales per customer and orders by year for each country</caption>
            <thead>
              <tr className="text-[11px] text-ink-2">
                <th scope="col" className="py-2 pr-3 font-medium">Country</th>
                <th scope="col" className="py-2 pr-3 text-right font-medium">Customers</th>
                <th scope="col" className="py-2 pr-3 text-right font-medium">Sales / customer</th>
                {YEARS.map((y) => (
                  <th key={y} scope="col" className="py-2 pl-3 text-right font-medium">
                    {y === 2022 ? '2022 YTD' : y}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {countries.map((c) => {
                const max = Math.max(...c.ordersByYear, 1)
                return (
                  <tr key={c.name} className="border-t border-line">
                    <th scope="row" className="py-2.5 pr-3 font-medium text-ink">{c.name}</th>
                    <td className="py-2.5 pr-3 text-right tabular-nums text-ink">{int(c.customers)}</td>
                    <td className="py-2.5 pr-3 text-right tabular-nums text-ink">{usd2(c.perCustomer)}</td>
                    {c.ordersByYear.map((o, i) => (
                      <td key={i} className="py-2.5 pl-3 text-right tabular-nums text-ink" title={`${o} orders in ${YEARS[i]}`}>
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            aria-hidden
                            className={clsx('inline-block h-1.5 rounded-full', i === 3 ? 'bg-ink-2/40' : 'bg-accent')}
                            style={{ width: `${Math.max(2, (o / max) * 28)}px` }}
                          />
                          {o}
                        </span>
                      </td>
                    ))}
                  </tr>
                )
              })}
            </tbody>
          </table>
          <p className="mt-2 text-[11px] text-ink-2">Orders by year; the 2022 bar is grey because the year is partial (7.6 months).</p>
        </div>
      </ChartCard>
    </Section>
  )
}

// ---------------------------------------------------------------- customers & loyalty
export function CustomerSection({ rows, rowsAnyLoyalty, filters }: { rows: Row[]; rowsAnyLoyalty: Row[]; filters: Filters }) {
  const { tokens: t } = useTheme()

  const cs = useMemo(() => customers(rows), [rows])
  const dist = useMemo(() => {
    const m = new Map<number, number>()
    for (const c of cs) m.set(c.orders, (m.get(c.orders) ?? 0) + 1)
    const maxOrders = Math.max(1, ...m.keys())
    return Array.from({ length: maxOrders }, (_, i) => ({ orders: i + 1, customers: m.get(i + 1) ?? 0 }))
  }, [cs])
  const repeaters = cs.filter((c) => c.orders > 1).length
  const repeatRate = cs.length ? repeaters / cs.length : 0

  // Ties broken by name so the list is stable; a tie at 10th place is called out below.
  const ranked = useMemo(() => [...cs].sort((a, b) => b.sales - a.sales || a.name.localeCompare(b.name)), [cs])
  const top10 = useMemo(() => ranked.slice(0, 10), [ranked])
  const tenth = top10[9]
  const tiedOut = tenth ? ranked.slice(10).filter((c) => Math.abs(c.sales - tenth.sales) < 0.005).length : 0
  const totalSales = useMemo(() => cs.reduce((s, c) => s + c.sales, 0), [cs])
  const top10Share = totalSales ? top10.reduce((s, c) => s + c.sales, 0) / totalSales : 0

  const loy = useMemo(() => loyaltyComparison(rowsAnyLoyalty), [rowsAnyLoyalty])

  const distOption = useMemo<ChartOption>(() => {
    const list = [...dist].reverse()
    return {
      grid: { left: 4, right: 48, top: 4, bottom: 26 },
      tooltip: tooltip(t, {
        trigger: 'item',
        formatter: (p: { dataIndex: number }) => {
          const d = list[p.dataIndex]
          return tipRow(t, d.orders > 1 ? t.series[0] : t.deemph, `${int(d.customers)} customers`, `${d.orders} order${d.orders > 1 ? 's' : ''}`)
        },
      }),
      xAxis: valueAxis(t, int, { splitNumber: 3 }),
      yAxis: categoryAxis(t, list.map((d) => `${d.orders} order${d.orders > 1 ? 's' : ''}`), { axisLabel: { color: t.ink, fontSize: 12 } }),
      series: [
        {
          type: 'bar',
          barMaxWidth: 18,
          barMinHeight: 2,
          label: { show: true, position: 'right', color: t.ink2, fontSize: 11, formatter: (p: { value: number }) => int(p.value) },
          data: list.map((d) => ({ value: d.customers, itemStyle: { color: d.orders > 1 ? t.series[0] : t.deemph, borderRadius: RADIUS_RIGHT } })),
        },
      ],
    }
  }, [dist, t])

  const topOption = useMemo<ChartOption>(() => {
    const list = [...top10].reverse()
    const blue = t.series[0]
    return {
      grid: { left: 4, right: 52, top: 4, bottom: 26 },
      tooltip: tooltip(t, {
        trigger: 'item',
        formatter: (p: { dataIndex: number }) => {
          const c = list[p.dataIndex]
          return tipHead(t, `${c.name} · ${c.country}`) + tipRow(t, blue, usd2(c.sales), `${c.orders} order${c.orders > 1 ? 's' : ''} · ${pct(c.sales / totalSales, 2)} of sales`)
        },
      }),
      xAxis: valueAxis(t, usdAxis, { splitNumber: 3 }),
      yAxis: categoryAxis(t, list.map((c) => c.name), { axisLabel: { color: t.ink, fontSize: 12, width: 120, overflow: 'truncate' } }),
      series: [
        {
          type: 'bar',
          barMaxWidth: 14,
          itemStyle: { color: blue, borderRadius: RADIUS_RIGHT },
          label: { show: true, position: 'right', color: t.ink2, fontSize: 11, formatter: (p: { value: number }) => usd0(p.value) },
          data: list.map((c) => c.sales),
        },
      ],
    }
  }, [top10, totalSales, t])

  // "Uplift" = card holders significantly better on repeat rate or spend per customer.
  const better = (test: TestResult | null, a: number, b: number) => !!test && test.p < 0.05 && a > b
  const noUplift =
    !better(loy.repeatTest, loy.yes.repeatRate, loy.no.repeatRate) &&
    !better(loy.salesPerCustomerTest, loy.yes.salesPerCustomer, loy.no.salesPerCustomer)
  return (
    <Section id="customers" eyebrow="Customers" title="One-time buyers, and a loyalty card that changes nothing">
      <ChartCard
        className="lg:col-span-4"
        title={
          !cs.length
            ? 'No orders match these filters'
            : repeaters === 0
              ? `No customer in this slice ordered twice (0 of ${int(cs.length)})`
              : `${repeatRate < 0.1 ? 'Only ' : ''}${pct(repeatRate)} of customers ordered twice or more (${int(repeaters)} of ${int(cs.length)})`
        }
        subtitle="Customers by number of orders placed in the filtered slice"
        table={{ columns: ['Orders placed', 'Customers'], numeric: [0, 1], rows: dist.map((d) => [d.orders, int(d.customers)]) }}
        note="Grey: one-time buyers. Revenue growth here can only come from new customers."
      >
        {cs.length ? (
          <>
            <div className="mb-3 flex items-baseline gap-2">
              <span className="text-[40px] font-semibold leading-none tracking-[-0.03em] text-ink">{pct(repeatRate)}</span>
              <span className="text-xs text-ink-2">repeat rate</span>
            </div>
            <Chart option={distOption} height={Math.max(120, dist.length * 34)} label="Bar chart of customers by number of orders" />
          </>
        ) : (
          <Empty height={200} />
        )}
      </ChartCard>

      <ChartCard
        className="lg:col-span-4"
        title={
          !loy.yes.customers || !loy.no.customers
            ? 'A comparison needs both card holders and non-holders in the slice'
            : noUplift
              ? 'Card holders don’t buy more often or spend more per customer'
              : 'Card holders buy more in this slice; check the p-values before acting'
        }
        subtitle={
          <>
            Loyalty card vs no card · two-sided tests, 5% level · computed live on the current filters
            {filters.loyalty !== 'all' ? ' (loyalty filter not applied here, so both groups show)' : ''}
          </>
        }
        table={{
          columns: ['Metric', 'Card holders', 'No card', 'Test', 'p-value'],
          numeric: [1, 2, 4],
          rows: [
            ['Customers', int(loy.yes.customers), int(loy.no.customers), '', ''],
            ['Sales per customer', usd2(loy.yes.salesPerCustomer), usd2(loy.no.salesPerCustomer), 'Mann-Whitney U', loy.salesPerCustomerTest ? loy.salesPerCustomerTest.p.toFixed(3) : 'n/a'],
            ['Avg order value', usd2(loy.yes.aov), usd2(loy.no.aov), 'Mann-Whitney U', loy.aovTest ? loy.aovTest.p.toFixed(3) : 'n/a'],
            ['Repeat rate', pct(loy.yes.repeatRate), pct(loy.no.repeatRate), 'Fisher exact', loy.repeatTest ? loy.repeatTest.p.toFixed(3) : 'n/a'],
          ],
        }}
        note="Correlational: loyalty is one flag with no sign-up date, so lower spend may reflect who signs up, not the card."
      >
        <LoyaltyCompare
          rows={[
            { label: 'Repeat rate', a: loy.yes.repeatRate, b: loy.no.repeatRate, fmt: (v) => pct(v), test: loy.repeatTest, testName: 'Fisher exact' },
            { label: 'Sales per customer', a: loy.yes.salesPerCustomer, b: loy.no.salesPerCustomer, fmt: usd2, test: loy.salesPerCustomerTest, testName: 'Mann-Whitney U' },
            { label: 'Avg order value', a: loy.yes.aov, b: loy.no.aov, fmt: usd2, test: loy.aovTest, testName: 'Mann-Whitney U' },
          ]}
          nA={loy.yes.customers}
          nB={loy.no.customers}
          colors={[t.series[0], t.series[1]]}
        />
      </ChartCard>

      <ChartCard
        className="lg:col-span-4"
        title={
          !top10.length
            ? 'No orders match these filters'
            : cs.length <= 10
              ? `${int(cs.length)} customer${cs.length > 1 ? 's' : ''} in this slice, ranked by sales`
              : `The top 10 customers are ${top10Share < 0.2 ? 'only ' : ''}${pct(top10Share)} of sales`
        }
        subtitle="Top 10 customers by sales, $ · names only"
        table={{
          columns: ['#', 'Customer', 'Country', 'Orders', 'Sales', 'Share'],
          numeric: [0, 3, 4, 5],
          rows: top10.map((c, i) => [i + 1, c.name, c.country, c.orders, usd2(c.sales), pct(c.sales / totalSales, 2)]),
        }}
        note={
          <>
            {tiedOut > 0 && (
              <>
                {tiedOut + 1} customers tie at {usd2(tenth.sales)} for 10th place; shown alphabetically.{' '}
              </>
            )}
            {top10[0] && totalSales ? `The biggest customer is ${pct(top10[0].sales / totalSales)} of sales: no concentration risk.` : ''}
          </>
        }
      >
        {top10.length ? <Chart option={topOption} height={320} label="Bar chart of the ten customers with the highest sales" /> : <Empty height={320} />}
      </ChartCard>
    </Section>
  )
}

function LoyaltyCompare({
  rows,
  nA,
  nB,
  colors,
}: {
  rows: { label: string; a: number; b: number; fmt: (v: number) => string; test: TestResult | null; testName: string }[]
  nA: number
  nB: number
  colors: [string, string]
}) {
  if (!nA || !nB)
    return <p className="py-10 text-center text-sm text-ink-2">Both groups are needed for a comparison; this slice has only one.</p>
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-2" aria-hidden>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-3 rounded-sm" style={{ background: colors[0] }} />
          Card holders ({int(nA)})
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-3 rounded-sm" style={{ background: colors[1] }} />
          No card ({int(nB)})
        </span>
      </div>
      {rows.map((r) => {
        const max = Math.max(r.a, r.b) || 1
        const sig = r.test ? r.test.p < 0.05 : null
        return (
          <div key={r.label} role="group" aria-label={`${r.label}: card holders ${r.fmt(r.a)}, no card ${r.fmt(r.b)}`}>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[13px] font-medium text-ink">{r.label}</span>
              <span
                className={clsx(
                  'rounded-full px-2 py-0.5 text-[11px] font-medium',
                  sig ? 'bg-[color-mix(in_oklab,var(--bad)_12%,transparent)] text-ink' : 'bg-wash text-ink-2',
                )}
                title={`${r.testName}, two-sided`}
              >
                {r.test ? `${pValue(r.test.p)} · ${sig ? 'significant' : 'not significant'}` : 'too few for a test'}
              </span>
            </div>
            {[
              { v: r.a, c: colors[0], n: 'Card' },
              { v: r.b, c: colors[1], n: 'No card' },
            ].map((x) => (
              <div key={x.n} className="mt-1.5 flex items-center gap-2" title={`${x.n === 'Card' ? 'Card holders' : 'No card'}: ${r.fmt(x.v)}`}>
                <span className="w-12 shrink-0 text-[11px] text-ink-2">{x.n}</span>
                <span className="h-2.5 flex-1 rounded-full bg-wash">
                  <span className="block h-full rounded-full" style={{ width: `${(x.v / max) * 100}%`, background: x.c }} />
                </span>
                <span className="w-14 shrink-0 text-right text-xs font-semibold tabular-nums text-ink">{r.fmt(x.v)}</span>
              </div>
            ))}
          </div>
        )
      })}
    </div>
  )
}

// ---------------------------------------------------------------- what changed vs the Excel original
export function AuditCallout({ allRows }: { allRows: Row[] }) {
  const { savedSlice, total, light } = useMemo(() => {
    const total = summarize(allRows).sales
    const saved = allRows.filter((r) => r.sizeKg === 0.2 && r.roast === 'Dark' && r.loyalty)
    return { savedSlice: summarize(saved).sales, total, light: allRows.filter((r) => r.roast === 'Light').length }
  }, [allRows])
  return (
    <section aria-labelledby="audit-h" className="card relative overflow-hidden p-5">
      <div className="absolute inset-y-0 left-0 w-1 bg-accent" aria-hidden />
      <div className="flex flex-col gap-4 lg:flex-row lg:gap-10">
        <div className="lg:w-72 lg:shrink-0">
          <div className="eyebrow">Audit</div>
          <h2 id="audit-h" className="mt-0.5 text-[15px] font-semibold text-ink">
            What changed vs the original Excel dashboard
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-ink-2">Findings from an audit of the source workbook, rechecked here against the order lines.</p>
        </div>
        <ul className="grid flex-1 gap-3 text-[13px] leading-relaxed text-ink sm:grid-cols-3">
          <li>
            <b className="font-semibold">It showed {pct(savedSlice / total)} of revenue.</b>{' '}
            <span className="text-ink-2">
              Slicers were saved on 0.2 kg + Dark + loyalty card, so “Total Coffee Sales” was {usd2(savedSlice)} of {usd2(total)}. Here filters start
              cleared and are always visible as chips.
            </span>
          </li>
          <li>
            <b className="font-semibold">Light roast was labelled “Large”.</b>{' '}
            <span className="text-ink-2">
              {int(light)} of {int(allRows.length)} lines, so roast read like a size (and “Excelsa” was spelled “Exelsa”). Labels now come from clean
              data.
            </span>
          </li>
          <li>
            <b className="font-semibold">Sales was the only measure.</b>{' '}
            <span className="text-ink-2">
              No profit, margin, orders or customers, and partial 2022 looked like a collapse. This version adds all of them, marks 2022 as YTD and only
              compares like for like.
            </span>
          </li>
        </ul>
      </div>
    </section>
  )
}

