// Row-level aggregation. Everything the dashboard shows for the filtered slice is
// computed here from coffee.json, so KPIs and charts always agree.
import type { Row } from './types.ts'
import { fisherExact, mannWhitneyU, mean, type TestResult } from './stats.ts'

// ---------------------------------------------------------------- dimensions
/** Coffee order = margin order (fixed by bean), so the colour/position of a bean never moves. */
export const COFFEES = ['Liberica', 'Excelsa', 'Arabica', 'Robusta'] as const
export const ROASTS = ['Light', 'Medium', 'Dark'] as const
export const SIZES = [0.2, 0.5, 1, 2.5] as const
export const COUNTRIES = ['United States', 'Ireland', 'United Kingdom'] as const
export const YEARS = [2019, 2020, 2021, 2022] as const

export type Period = 'all' | '2019' | '2020' | '2021' | '2022'
export type LoyaltyFilter = 'all' | 'yes' | 'no'

export interface Filters {
  period: Period
  country: string[]
  coffee: string[]
  roast: string[]
  size: number[]
  loyalty: LoyaltyFilter
}

export const EMPTY_FILTERS: Filters = { period: 'all', country: [], coffee: [], roast: [], size: [], loyalty: 'all' }

export type FilterKey = keyof Filters

export const PERIOD_LABEL: Record<Period, string> = {
  all: 'All dates',
  '2019': '2019',
  '2020': '2020',
  '2021': '2021',
  '2022': '2022 YTD',
}

export function hasDimFilter(f: Filters) {
  return f.country.length + f.coffee.length + f.roast.length + f.size.length > 0 || f.loyalty !== 'all'
}
export function isFiltered(f: Filters) {
  return f.period !== 'all' || hasDimFilter(f)
}

export function applyFilters(rows: Row[], f: Filters, ignore: FilterKey[] = []): Row[] {
  const use = (k: FilterKey) => !ignore.includes(k)
  const year = use('period') && f.period !== 'all' ? f.period : null
  const country = use('country') && f.country.length ? new Set(f.country) : null
  const coffee = use('coffee') && f.coffee.length ? new Set(f.coffee) : null
  const roast = use('roast') && f.roast.length ? new Set(f.roast) : null
  const size = use('size') && f.size.length ? new Set(f.size) : null
  const loyalty = use('loyalty') && f.loyalty !== 'all' ? f.loyalty === 'yes' : null
  return rows.filter(
    (r) =>
      (year === null || r.date.startsWith(year)) &&
      (country === null || country.has(r.country)) &&
      (coffee === null || coffee.has(r.coffee)) &&
      (roast === null || roast.has(r.roast)) &&
      (size === null || size.has(r.sizeKg)) &&
      (loyalty === null || r.loyalty === loyalty),
  )
}

// ---------------------------------------------------------------- summaries
export interface Summary {
  sales: number
  profit: number
  margin: number
  orders: number
  customers: number
  qty: number
  kg: number
  aov: number
  lines: number
}

export function summarize(rows: Row[]): Summary {
  let sales = 0
  let profit = 0
  let qty = 0
  let kg = 0
  const orders = new Set<string>()
  const customers = new Set<string>()
  for (const r of rows) {
    sales += r.sales
    profit += r.profit
    qty += r.qty
    kg += r.qty * r.sizeKg
    orders.add(r.order)
    customers.add(r.customer)
  }
  return {
    sales,
    profit,
    margin: sales ? profit / sales : 0,
    orders: orders.size,
    customers: customers.size,
    qty,
    kg,
    aov: orders.size ? sales / orders.size : 0,
    lines: rows.length,
  }
}

export function groupSummary<K>(rows: Row[], key: (r: Row) => K): Map<K, Summary> {
  const buckets = new Map<K, Row[]>()
  for (const r of rows) {
    const k = key(r)
    const b = buckets.get(k)
    if (b) b.push(r)
    else buckets.set(k, [r])
  }
  const out = new Map<K, Summary>()
  for (const [k, b] of buckets) out.set(k, summarize(b))
  return out
}

// ---------------------------------------------------------------- time
export const ym = (date: string) => date.slice(0, 7)

/** Every month Jan 2019 .. month of lastDate, inclusive. */
export function allMonths(lastDate: string): string[] {
  const out: string[] = []
  const end = ym(lastDate)
  for (let y = 2019; ; y++) {
    for (let m = 1; m <= 12; m++) {
      const k = `${y}-${String(m).padStart(2, '0')}`
      out.push(k)
      if (k === end) return out
    }
  }
}

/** Is the month of lastDate incomplete? (true for Aug 2022: data ends on the 19th.) */
export function lastMonthPartial(lastDate: string) {
  const d = new Date(`${lastDate}T00:00:00Z`)
  const next = new Date(d)
  next.setUTCDate(d.getUTCDate() + 1)
  return next.getUTCMonth() === d.getUTCMonth()
}

/** Complete months inside the selected period (partial last month dropped). */
export function periodMonths(period: Period, lastDate: string): string[] {
  let months = allMonths(lastDate)
  if (lastMonthPartial(lastDate)) months = months.slice(0, -1)
  return period === 'all' ? months : months.filter((m) => m.startsWith(period))
}

export function monthly(rows: Row[], months: string[]): Summary[] {
  const g = groupSummary(rows, (r) => ym(r.date))
  const empty = summarize([])
  return months.map((m) => g.get(m) ?? empty)
}

// ---------------------------------------------------------------- KPI deltas
export interface Comparison {
  current: Summary
  previous: Summary
  /** e.g. "vs 2020" or "Jan–Jul ’22 vs Jan–Jul ’21" */
  label: string
  /** Short form for tight tiles */
  short: string
}

const janJul = (rows: Row[], year: number) =>
  rows.filter((r) => r.date.startsWith(String(year)) && Number(r.date.slice(5, 7)) <= 7)

/**
 * Only honest comparisons: full year vs previous full year, or like-for-like
 * Jan–Jul when 2022 (partial, data to Aug 19) is involved.
 * `rows` must already carry every filter except the period.
 */
export function comparison(rows: Row[], period: Period): Comparison | null {
  if (period === '2019') return null
  if (period === '2020' || period === '2021') {
    const y = Number(period)
    return {
      current: summarize(rows.filter((r) => r.date.startsWith(String(y)))),
      previous: summarize(rows.filter((r) => r.date.startsWith(String(y - 1)))),
      label: `${y} vs ${y - 1} (full years)`,
      short: `vs ${y - 1}`,
    }
  }
  return {
    current: summarize(janJul(rows, 2022)),
    previous: summarize(janJul(rows, 2021)),
    label: 'Jan–Jul 2022 vs Jan–Jul 2021 (like-for-like; 2022 is partial)',
    short: 'Jan–Jul ’22 vs ’21',
  }
}

// ---------------------------------------------------------------- customers & loyalty
export interface CustomerAgg {
  id: string
  name: string
  country: string
  loyalty: boolean
  sales: number
  orders: number
}

export function customers(rows: Row[]): CustomerAgg[] {
  const m = new Map<string, CustomerAgg & { orderSet: Set<string> }>()
  for (const r of rows) {
    let c = m.get(r.customer)
    if (!c) {
      c = { id: r.customer, name: r.name, country: r.country, loyalty: r.loyalty, sales: 0, orders: 0, orderSet: new Set() }
      m.set(r.customer, c)
    }
    c.sales += r.sales
    c.orderSet.add(r.order)
  }
  return [...m.values()].map(({ orderSet, ...c }) => ({ ...c, orders: orderSet.size }))
}

export interface LoyaltyGroup {
  customers: number
  orders: number
  salesPerCustomer: number
  aov: number
  repeatRate: number
  repeaters: number
}

export interface LoyaltyComparison {
  yes: LoyaltyGroup
  no: LoyaltyGroup
  salesPerCustomerTest: TestResult | null
  aovTest: TestResult | null
  repeatTest: TestResult | null
}

export function loyaltyComparison(rows: Row[]): LoyaltyComparison {
  const cs = customers(rows)
  const orderSales = new Map<string, { loyalty: boolean; sales: number }>()
  for (const r of rows) {
    const o = orderSales.get(r.order)
    if (o) o.sales += r.sales
    else orderSales.set(r.order, { loyalty: r.loyalty, sales: r.sales })
  }
  const group = (flag: boolean): LoyaltyGroup & { spc: number[]; aovs: number[] } => {
    const c = cs.filter((x) => x.loyalty === flag)
    const o = [...orderSales.values()].filter((x) => x.loyalty === flag).map((x) => x.sales)
    const repeaters = c.filter((x) => x.orders > 1).length
    return {
      customers: c.length,
      orders: o.length,
      salesPerCustomer: mean(c.map((x) => x.sales)),
      aov: mean(o),
      repeatRate: c.length ? repeaters / c.length : 0,
      repeaters,
      spc: c.map((x) => x.sales),
      aovs: o,
    }
  }
  const { spc: sy, aovs: ay, ...yes } = group(true)
  const { spc: sn, aovs: an, ...no } = group(false)
  return {
    yes,
    no,
    salesPerCustomerTest: mannWhitneyU(sy, sn),
    aovTest: mannWhitneyU(ay, an),
    repeatTest:
      yes.customers && no.customers
        ? fisherExact(yes.repeaters, yes.customers - yes.repeaters, no.repeaters, no.customers - no.repeaters)
        : null,
  }
}

// ---------------------------------------------------------------- catalogue price
/** Average catalogue price per 100 g by bag size (one entry per product = coffee × roast × size). */
export function pricePer100g(rows: Row[]): { size: number; price: number; products: number }[] {
  const products = new Map<string, Row>()
  for (const r of rows) products.set(`${r.coffee}|${r.roast}|${r.sizeKg}`, r)
  return SIZES.map((size) => {
    const ps = [...products.values()].filter((r) => r.sizeKg === size)
    return { size, price: mean(ps.map((r) => r.unitPrice / (r.sizeKg * 10))), products: ps.length }
  }).filter((d) => d.products > 0)
}
