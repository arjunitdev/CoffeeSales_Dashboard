// Shapes of the JSON files in public/data (read-only, produced by /analysis).

export interface Row {
  date: string // YYYY-MM-DD
  order: string
  customer: string
  name: string
  country: string
  loyalty: boolean
  coffee: string
  roast: string
  sizeKg: number
  qty: number
  unitPrice: number
  sales: number
  profit: number
}

export interface CoffeeData {
  rows: Row[]
  lastDate: string
}

export interface YearKpi {
  year: number
  partial: boolean
  sales: number
  profit: number
  margin: number
  orders: number
  customers: number
  units: number
  kg: number
  aov: number
  sales_yoy: number | null
}

export interface AnalystKpis {
  years: YearKpi[]
  totals: {
    sales: number
    profit: number
    margin: number
    orders: number
    customers: number
    units: number
    kg: number
    aov: number
  }
  lfl_2022_vs_2021_jan_jul: { sales_2021: number; sales_2022: number; change: number }
}

export interface ForecastPoint {
  month: string // YYYY-MM
  actual: number | null
  forecast: number | null
  lo: number | null
  hi: number | null
}

export interface ScientistForecast {
  method: string
  backtest: {
    metric: string
    value: number
    test_period: string
    baseline: string
    baseline_value: number
    candidates: { name: string; mape: number }[]
  }
  series: ForecastPoint[]
  note: string
}

export interface ScientistTests {
  trend: { slope_per_month: number; p_value: number }
  seasonality: { test: string; p_value: number }
  loyalty: {
    customers_yes: number
    customers_no: number
    sales_per_customer_yes: number
    sales_per_customer_no: number
    aov_yes: number
    aov_no: number
    repeat_rate_yes: number
    repeat_rate_no: number
    test: string
    p_value: number
  }
  repeat_rate: number
  economics: { coffee: string; margin: number; sales: number; profit: number }[]
  price_per_100g_by_size: { size_kg: number; avg_price_per_100g: number }[]
}

export interface Dataset {
  coffee: CoffeeData
  kpis: AnalystKpis
  forecast: ScientistForecast
  tests: ScientistTests
}
