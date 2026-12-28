import { useMemo } from 'react'
import type { Dataset } from '../lib/types.ts'
import { COFFEES, customers, groupSummary, loyaltyComparison, periodMonths, pricePer100g, summarize, comparison, monthly } from '../lib/metrics.ts'
import { int, pct, pctSigned, pValue, usd0, usd2 } from '../lib/format.ts'

interface Finding {
  tag: string
  stat: string
  title: string
  body: string
  target: string
}

/** 4–6 findings, each computed at runtime from the rows or quoted from the analysis JSON. Whole business, all dates. */
export function Findings({ data }: { data: Dataset }) {
  const items = useMemo<Finding[]>(() => {
    const rows = data.coffee.rows
    const { tests } = data
    const tot = summarize(rows)

    const months = periodMonths('all', data.coffee.lastDate)
    const avgMonth = tot.sales && monthly(rows, months).reduce((s, m) => s + m.sales, 0) / months.length

    const y20 = summarize(rows.filter((r) => r.date.startsWith('2020')))
    const y21 = summarize(rows.filter((r) => r.date.startsWith('2021')))
    const lfl = comparison(rows, 'all')!
    const lflChange = lfl.current.sales / lfl.previous.sales - 1

    const byCoffee = groupSummary(rows, (r) => r.coffee)
    const top = byCoffee.get(COFFEES[0])!
    const low = byCoffee.get(COFFEES[COFFEES.length - 1])!

    const bySize = groupSummary(rows, (r) => r.sizeKg)
    const big = bySize.get(2.5)!
    const ppg = pricePer100g(rows)
    const p02 = ppg.find((p) => p.size === 0.2)!.price
    const p25 = ppg.find((p) => p.size === 2.5)!.price

    const cs = customers(rows)
    const repeaters = cs.filter((c) => c.orders > 1).length
    const top10 = [...cs].sort((a, b) => b.sales - a.sales).slice(0, 10).reduce((s, c) => s + c.sales, 0)

    const loy = loyaltyComparison(rows)

    return [
      {
        tag: 'Trend',
        stat: `${usd0(avgMonth)}/mo`,
        title: 'Sales are flat noise',
        body: `No trend (${tests.trend.slope_per_month >= 0 ? '+' : ''}${usd2(tests.trend.slope_per_month)}/month, ${pValue(tests.trend.p_value)}) and no seasonality (${pValue(tests.seasonality.p_value)}). One month’s spike or dip is not a signal.`,
        target: 'forecast',
      },
      {
        tag: 'Growth',
        stat: pctSigned(lflChange),
        title: '2021’s growth did not carry into 2022',
        body: `2021 grew ${pctSigned(y21.sales / y20.sales - 1)} on 2020, but Jan–Jul 2022 is ${pctSigned(lflChange)} vs Jan–Jul 2021 (${usd0(lfl.current.sales)} vs ${usd0(lfl.previous.sales)}).`,
        target: 'forecast',
      },
      {
        tag: 'Margin',
        stat: `${pct(top.margin, 0)} vs ${pct(low.margin, 0)}`,
        title: 'Bean type sets the margin',
        body: `${COFFEES[0]} is ${pct(top.sales / tot.sales)} of sales but ${pct(top.profit / tot.profit)} of profit; ${COFFEES[3]} is ${pct(low.sales / tot.sales)} of sales and ${pct(low.profit / tot.profit)} of profit. Mix is the only margin lever.`,
        target: 'beans',
      },
      {
        tag: 'Mix',
        stat: pct(big.sales / tot.sales),
        title: '2.5 kg bags are half the business',
        body: `${pct(big.sales / tot.sales)} of sales from ${pct(big.qty / tot.qty)} of bags. Price per 100 g drops ${pct(1 - p25 / p02, 0)} from 0.2 kg (${usd2(p02)}) to 2.5 kg (${usd2(p25)}).`,
        target: 'size',
      },
      {
        tag: 'Retention',
        stat: pct(repeaters / cs.length),
        title: 'Almost nobody orders twice',
        body: `${int(repeaters)} of ${int(cs.length)} customers placed a second order. The top 10 customers add up to ${pct(top10 / tot.sales)} of sales: revenue depends on new buyers.`,
        target: 'customers',
      },
      {
        tag: 'Loyalty',
        stat: 'No uplift',
        title: 'The loyalty card is not changing behaviour',
        body: `Repeat rate ${pct(loy.yes.repeatRate)} with card vs ${pct(loy.no.repeatRate)} without (${pValue(loy.repeatTest!.p)}, not significant). Card holders spend less per order (${usd2(loy.yes.aov)} vs ${usd2(loy.no.aov)}).`,
        target: 'customers',
      },
    ]
  }, [data])

  return (
    <section aria-labelledby="findings-h" className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="findings-h" className="text-lg font-semibold tracking-[-0.01em] text-ink">
          Key findings
        </h2>
        <span className="text-xs text-ink-2">Whole business, all dates · not affected by filters</span>
      </div>
      <ol className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {items.map((f, i) => (
          <li key={f.tag} className="card group relative flex flex-col p-4">
            <div className="flex items-center justify-between">
              <span className="eyebrow">
                <span className="mr-1.5 tabular-nums text-ink-2/70">{String(i + 1).padStart(2, '0')}</span>
                {f.tag}
              </span>
              <span className="text-[22px] font-semibold tracking-[-0.02em] text-ink">{f.stat}</span>
            </div>
            <h3 className="mt-2 text-[15px] font-semibold leading-snug text-ink">{f.title}</h3>
            <p className="mt-1 text-[13px] leading-relaxed text-ink-2">{f.body}</p>
            <button
              type="button"
              onClick={() => document.getElementById(f.target)?.scrollIntoView({ block: 'start' })}
              className="mt-3 self-start text-xs font-medium text-accent-ink hover:underline"
            >
              See the chart <span aria-hidden>→</span>
            </button>
          </li>
        ))}
      </ol>
    </section>
  )
}
