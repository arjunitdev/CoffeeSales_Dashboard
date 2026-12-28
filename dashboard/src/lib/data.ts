import type { AnalystKpis, CoffeeData, Dataset, Row, ScientistForecast, ScientistTests } from './types.ts'

/**
 * coffee.json stores line profit rounded to 4 dp (e.g. 12.375 × 11% = 1.36125 -> 1.3613).
 * In the source price list profit is a fixed whole-percent margin of price per bean
 * (Liberica 13%, Excelsa 11%, Arabica 9%, Robusta 6%), so the unrounded value can be
 * recovered exactly. We only replace a value when the recovered one rounds back to the
 * stored one; otherwise the stored value is kept. This makes total profit $4,520.2174
 * (as in the analysis) instead of drifting by half a cent.
 */
export function normalizeRows(rows: Row[]): Row[] {
  return rows.map((r) => {
    if (!r.sales) return r
    const exact = (Math.round((r.profit / r.sales) * 100) / 100) * r.sales
    return Math.abs(exact - r.profit) <= 0.00005 + 1e-12 ? { ...r, profit: exact } : r
  })
}

async function getJson<T>(file: string): Promise<T> {
  const res = await fetch(`./data/${file}`)
  if (!res.ok) throw new Error(`Could not load ${file} (${res.status})`)
  return (await res.json()) as T
}

export async function loadDataset(): Promise<Dataset> {
  const [coffee, kpis, forecast, tests] = await Promise.all([
    getJson<CoffeeData>('coffee.json'),
    getJson<AnalystKpis>('analyst-kpis.json'),
    getJson<ScientistForecast>('scientist-forecast.json'),
    getJson<ScientistTests>('scientist-tests.json'),
  ])
  return { coffee: { ...coffee, rows: normalizeRows(coffee.rows) }, kpis, forecast, tests }
}
