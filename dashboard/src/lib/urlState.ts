import { COFFEES, COUNTRIES, EMPTY_FILTERS, ROASTS, SIZES, type Filters, type Period } from './metrics.ts'

// Filter state lives in the URL hash so a view can be shared: #y=2021&coffee=Liberica,Robusta
const PERIODS: Period[] = ['all', '2019', '2020', '2021', '2022']

const pick = <T,>(raw: string | null, allowed: readonly T[], parse: (s: string) => T): T[] =>
  raw
    ? raw
        .split(',')
        .map(parse)
        .filter((v) => allowed.includes(v))
    : []

export function readHash(hash = window.location.hash): Filters {
  const p = new URLSearchParams(hash.replace(/^#/, ''))
  const y = p.get('y') as Period | null
  const l = p.get('loyalty')
  return {
    period: y && PERIODS.includes(y) ? y : 'all',
    country: pick(p.get('country'), COUNTRIES as readonly string[], decodeURIComponent),
    coffee: pick(p.get('coffee'), COFFEES as readonly string[], String),
    roast: pick(p.get('roast'), ROASTS as readonly string[], String),
    size: pick(p.get('size'), SIZES as readonly number[], Number),
    loyalty: l === 'yes' || l === 'no' ? l : 'all',
  }
}

export function writeHash(f: Filters) {
  const p = new URLSearchParams()
  if (f.period !== EMPTY_FILTERS.period) p.set('y', f.period)
  if (f.country.length) p.set('country', f.country.join(','))
  if (f.coffee.length) p.set('coffee', f.coffee.join(','))
  if (f.roast.length) p.set('roast', f.roast.join(','))
  if (f.size.length) p.set('size', f.size.join(','))
  if (f.loyalty !== 'all') p.set('loyalty', f.loyalty)
  const s = p.toString()
  const url = `${window.location.pathname}${window.location.search}${s ? `#${s}` : ''}`
  if (url !== `${window.location.pathname}${window.location.search}${window.location.hash}`) {
    history.replaceState(null, '', url)
  }
}
