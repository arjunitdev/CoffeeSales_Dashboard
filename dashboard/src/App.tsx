import { useEffect, useMemo, useState } from 'react'
import type { Dataset } from './lib/types.ts'
import { loadDataset } from './lib/data.ts'
import { applyFilters, type Filters } from './lib/metrics.ts'
import { readHash, writeHash } from './lib/urlState.ts'
import { dayLabel } from './lib/format.ts'
import { Header } from './components/Header.tsx'
import { FilterBar } from './components/FilterBar.tsx'
import { KpiRow } from './components/KpiRow.tsx'
import { Findings } from './components/Findings.tsx'
import { ForecastSection } from './sections/ForecastSection.tsx'
import { BeanSection, SizeSection } from './sections/MixSections.tsx'
import { AuditCallout, CountrySection, CustomerSection } from './sections/PeopleSections.tsx'

export default function App() {
  const [data, setData] = useState<Dataset | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [filters, setFilters] = useState<Filters>(() => readHash())

  useEffect(() => {
    loadDataset().then(setData, (e: unknown) => setError(e instanceof Error ? e.message : String(e)))
  }, [])

  useEffect(() => writeHash(filters), [filters])
  useEffect(() => {
    const onHash = () => setFilters(readHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const all = data?.coffee.rows
  const rows = useMemo(() => (all ? applyFilters(all, filters) : []), [all, filters])
  const rowsAllDates = useMemo(() => (all ? applyFilters(all, filters, ['period']) : []), [all, filters])
  const rowsAnyLoyalty = useMemo(() => (all ? applyFilters(all, filters, ['loyalty']) : []), [all, filters])

  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-surface focus:px-3 focus:py-2">
        Skip to content
      </a>
      <Header />
      <main id="main" className="mx-auto flex max-w-[1440px] flex-col gap-8 px-4 pb-16 pt-5 sm:px-6 lg:px-8">
        {error && (
          <div className="card p-6 text-sm text-ink" role="alert">
            Couldn’t load the data: {error}
          </div>
        )}
        {!data && !error && <LoadingState />}
        {data && (
          <>
            <div className="relative z-20 -mx-4 lg:sticky lg:top-14 border-b border-transparent bg-[color-mix(in_oklab,var(--page)_88%,transparent)] px-4 py-3 backdrop-blur-xl sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
              <FilterBar filters={filters} onChange={setFilters} lineCount={rows.length} totalLines={data.coffee.rows.length} />
            </div>
            <KpiRow rows={rows} rowsAllDates={rowsAllDates} filters={filters} lastDate={data.coffee.lastDate} />
            <Findings data={data} />
            <ForecastSection data={data} rows={rows} filters={filters} />
            <BeanSection rows={rows} />
            <SizeSection rows={rows} />
            <CountrySection rows={rows} rowsAllDates={rowsAllDates} filters={filters} />
            <CustomerSection rows={rows} rowsAnyLoyalty={rowsAnyLoyalty} filters={filters} />
            <AuditCallout allRows={data.coffee.rows} />
          </>
        )}
      </main>
      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-1.5 px-4 py-6 text-xs leading-relaxed text-ink-2 sm:px-6 lg:px-8">
          <p>
            Data: Online coffee-bean orders (Jan 2019 – Aug 2022), from the original Excel project’s source workbook. Analysis pipeline: /analysis
            (Python). Built with Vite, React, ECharts.
          </p>
          <p>
            Data through {data ? dayLabel(data.coffee.lastDate) : 'Aug 19, 2022'} · 2022 figures are year to date · Currency is not stated in the source;
            all amounts shown in $. ·{' '}
            <a className="underline decoration-line-strong underline-offset-2 hover:text-ink" href="https://github.com/arjunitdev/CoffeeSales_Dashboard">
              github.com/arjunitdev/CoffeeSales_Dashboard
            </a>
          </p>
        </div>
      </footer>
    </>
  )
}

function LoadingState() {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-busy="true" aria-label="Loading data">
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} className="card h-28 animate-pulse" />
      ))}
    </div>
  )
}
