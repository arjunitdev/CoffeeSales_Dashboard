// Checks that the dashboard's row-level aggregation reproduces the analysis JSON.
// Run: npm run verify   (Node >= 22.18, native TypeScript type stripping)
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import type { AnalystKpis, CoffeeData, ScientistTests } from '../src/lib/types.ts'
import { normalizeRows } from '../src/lib/data.ts'
import { EMPTY_FILTERS, applyFilters, comparison, customers, loyaltyComparison, pricePer100g, summarize } from '../src/lib/metrics.ts'

const dir = fileURLToPath(new URL('../public/data/', import.meta.url))
const load = <T>(f: string): T => JSON.parse(readFileSync(dir + f, 'utf8')) as T
const coffee = load<CoffeeData>('coffee.json')
const kpis = load<AnalystKpis>('analyst-kpis.json')
const tests = load<ScientistTests>('scientist-tests.json')

let failed = 0
const check = (name: string, got: number, want: number, tol = 0.005) => {
  const ok = Math.abs(got - want) <= tol
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name.padEnd(34)} got ${got.toFixed(4).padStart(12)}  want ${want.toFixed(4).padStart(12)}`)
}

coffee.rows = normalizeRows(coffee.rows)
const rows = applyFilters(coffee.rows, EMPTY_FILTERS)
const s = summarize(rows)
const t = kpis.totals
check('sales', s.sales, t.sales)
check('profit', s.profit, t.profit)
check('margin', s.margin, t.margin, 0.0001)
check('orders', s.orders, t.orders, 0)
check('customers', s.customers, t.customers, 0)
check('bags (qty)', s.qty, t.units, 0)
check('kg', s.kg, t.kg, 0.01)
check('aov', s.aov, t.aov)

for (const y of kpis.years) {
  const ys = summarize(applyFilters(coffee.rows, { ...EMPTY_FILTERS, period: String(y.year) as '2019' }))
  check(`${y.year} sales`, ys.sales, y.sales)
  check(`${y.year} orders`, ys.orders, y.orders, 0)
}
const lfl = comparison(rows, 'all')!
check('LFL Jan–Jul 2021 sales', lfl.previous.sales, kpis.lfl_2022_vs_2021_jan_jul.sales_2021)
check('LFL Jan–Jul 2022 sales', lfl.current.sales, kpis.lfl_2022_vs_2021_jan_jul.sales_2022)

const cs = customers(rows)
check('repeat rate', cs.filter((c) => c.orders > 1).length / cs.length, tests.repeat_rate, 0.0001)

const lc = loyaltyComparison(rows)
const L = tests.loyalty
check('loyalty customers yes', lc.yes.customers, L.customers_yes, 0)
check('loyalty sales/customer yes', lc.yes.salesPerCustomer, L.sales_per_customer_yes)
check('loyalty sales/customer no', lc.no.salesPerCustomer, L.sales_per_customer_no)
check('loyalty AOV yes', lc.yes.aov, L.aov_yes)
check('loyalty AOV no', lc.no.aov, L.aov_no)
check('loyalty repeat yes', lc.yes.repeatRate, L.repeat_rate_yes, 0.0001)
check('MWU sales/customer p (JSON)', lc.salesPerCustomerTest!.p, L.p_value, 0.0005)
check('MWU AOV p (findings.md 0.014)', lc.aovTest!.p, 0.014, 0.0005)
check('Fisher repeat p (findings.md 0.84)', lc.repeatTest!.p, 0.84, 0.005)

for (const p of pricePer100g(rows)) {
  const want = tests.price_per_100g_by_size.find((x) => x.size_kg === p.size)!.avg_price_per_100g
  check(`price/100g ${p.size} kg`, p.price, want, 0.0001)
}

console.log(failed ? `\n${failed} check(s) FAILED` : '\nAll checks passed')
process.exit(failed ? 1 : 0)
