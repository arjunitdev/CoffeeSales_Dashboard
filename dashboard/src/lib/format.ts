const cache = new Map<string, Intl.NumberFormat>()
function nf(key: string, opts: Intl.NumberFormatOptions) {
  let f = cache.get(key)
  if (!f) {
    f = new Intl.NumberFormat('en-US', opts)
    cache.set(key, f)
  }
  return f
}

/** $45.1K, $4.52K, $1.00M: compact with 3 significant digits (KPI tiles). */
export const usdCompact = (v: number) =>
  nf('usdc', { style: 'currency', currency: 'USD', notation: 'compact', maximumSignificantDigits: 3 }).format(v)

/** $45,134 */
export const usd0 = (v: number) =>
  nf('usd0', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(v)

/** Round half away from zero at 2 dp, robust to binary float sums (619.545 -> 619.55). */
const cents = (v: number) => Math.round(v * 100 + (v >= 0 ? 1e-6 : -1e-6)) / 100

/** $45,134.26 */
export const usd2 = (v: number) =>
  nf('usd2', { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(cents(v))

/** Axis ticks: $1,500 under 10K, $12K above. */
export const usdAxis = (v: number) =>
  Math.abs(v) >= 10_000
    ? nf('usdax', { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 1 }).format(v)
    : usd0(v)

export const int = (v: number) => nf('int', { maximumFractionDigits: 0 }).format(v)
export const num1 = (v: number) => nf('num1', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(v)

/** 0.1302 -> "13.0%" (digits configurable) */
export const pct = (v: number, digits = 1) =>
  nf(`pct${digits}`, { style: 'percent', minimumFractionDigits: digits, maximumFractionDigits: digits }).format(v)

const minus = (s: string) => s.replace('-', '\u2212')

/** Signed percent for deltas: +13.6%, −0.9% */
export const pctSigned = (v: number, digits = 1) =>
  minus(
    nf(`pcts${digits}`, {
      style: 'percent',
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
      signDisplay: 'exceptZero',
    }).format(v),
  )

/** Signed percentage points: +0.2 pp */
export const ppSigned = (v: number) =>
  `${minus(nf('pps', { minimumFractionDigits: 1, maximumFractionDigits: 1, signDisplay: 'exceptZero' }).format(v * 100))} pp`

/** p-values: "p = 0.65", "p = 0.052", "p < 0.001" (3 dp below 0.1 so values near 0.05 stay readable). */
export const pValue = (p: number) => (p < 0.001 ? 'p < 0.001' : `p = ${p < 0.1 ? p.toFixed(3) : p.toFixed(2)}`)

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
/** "2022-08" -> "Aug 2022" */
export const monthLabel = (ym: string) => `${MONTHS[Number(ym.slice(5, 7)) - 1]} ${ym.slice(0, 4)}`
/** "2022-08" -> "Aug ’22" */
export const monthShort = (ym: string) => `${MONTHS[Number(ym.slice(5, 7)) - 1]} ’${ym.slice(2, 4)}`
/** "2022-08-19" -> "Aug 19, 2022" */
export const dayLabel = (ymd: string) => `${MONTHS[Number(ymd.slice(5, 7)) - 1]} ${Number(ymd.slice(8, 10))}, ${ymd.slice(0, 4)}`

export const sizeLabel = (kg: number) => `${kg} kg`
