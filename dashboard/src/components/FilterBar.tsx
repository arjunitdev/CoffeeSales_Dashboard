import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import clsx from 'clsx'
import {
  COFFEES,
  COUNTRIES,
  EMPTY_FILTERS,
  PERIOD_LABEL,
  ROASTS,
  SIZES,
  isFiltered,
  type Filters,
  type LoyaltyFilter,
  type Period,
} from '../lib/metrics.ts'
import { int, sizeLabel } from '../lib/format.ts'

interface Props {
  filters: Filters
  onChange: (f: Filters) => void
  lineCount: number
  totalLines: number
}

const PERIODS: Period[] = ['all', '2019', '2020', '2021', '2022']
const LOYALTY_LABEL: Record<LoyaltyFilter, string> = { all: 'Everyone', yes: 'Card holders', no: 'No card' }

export function FilterBar({ filters: f, onChange, lineCount, totalLines }: Props) {
  const set = <K extends keyof Filters>(k: K, v: Filters[K]) => onChange({ ...f, [k]: v })
  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v])

  const chips: { key: string; label: string; clear: () => void }[] = []
  if (f.period !== 'all') chips.push({ key: 'p', label: PERIOD_LABEL[f.period], clear: () => set('period', 'all') })
  for (const c of f.country) chips.push({ key: `c${c}`, label: c, clear: () => set('country', f.country.filter((x) => x !== c)) })
  for (const c of f.coffee) chips.push({ key: `b${c}`, label: c, clear: () => set('coffee', f.coffee.filter((x) => x !== c)) })
  for (const r of f.roast) chips.push({ key: `r${r}`, label: `${r} roast`, clear: () => set('roast', f.roast.filter((x) => x !== r)) })
  for (const s of f.size) chips.push({ key: `s${s}`, label: sizeLabel(s), clear: () => set('size', f.size.filter((x) => x !== s)) })
  if (f.loyalty !== 'all') chips.push({ key: 'l', label: LOYALTY_LABEL[f.loyalty], clear: () => set('loyalty', 'all') })

  return (
    <section aria-label="Filters" className="flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <div className="seg" role="group" aria-label="Date range">
          {PERIODS.map((p) => (
            <button key={p} type="button" aria-pressed={f.period === p} onClick={() => set('period', p)} className="!px-2.5 !py-[7px] !text-xs">
              {p === 'all' ? 'All' : PERIOD_LABEL[p]}
            </button>
          ))}
        </div>
        <span className="mx-1 hidden h-5 w-px bg-line sm:block" aria-hidden />
        <MultiSelect label="Country" options={[...COUNTRIES]} value={f.country} onToggle={(v) => set('country', toggle(f.country, v))} onClear={() => set('country', [])} />
        <MultiSelect label="Coffee" options={[...COFFEES]} value={f.coffee} onToggle={(v) => set('coffee', toggle(f.coffee, v))} onClear={() => set('coffee', [])} />
        <MultiSelect label="Roast" options={[...ROASTS]} value={f.roast} onToggle={(v) => set('roast', toggle(f.roast, v))} onClear={() => set('roast', [])} />
        <MultiSelect
          label="Size"
          options={[...SIZES]}
          format={sizeLabel}
          value={f.size}
          onToggle={(v) => set('size', toggle(f.size, v))}
          onClear={() => set('size', [])}
        />
        <Popover label="Loyalty card" active={f.loyalty !== 'all'} badge={f.loyalty !== 'all' ? LOYALTY_LABEL[f.loyalty] : undefined}>
          {(close) => (
            <fieldset className="flex flex-col">
              <legend className="sr-only">Loyalty card</legend>
              {(['all', 'yes', 'no'] as LoyaltyFilter[]).map((v) => (
                <label key={v} className="option">
                  <input
                    type="radio"
                    name="loyalty"
                    checked={f.loyalty === v}
                    onChange={() => {
                      set('loyalty', v)
                      close()
                    }}
                    className="accent-[var(--accent)]"
                  />
                  {LOYALTY_LABEL[v]}
                </label>
              ))}
            </fieldset>
          )}
        </Popover>
        <button
          type="button"
          className="btn btn-ghost"
          onClick={() => onChange(EMPTY_FILTERS)}
          disabled={!isFiltered(f)}
          style={{ opacity: isFiltered(f) ? 1 : 0.45, cursor: isFiltered(f) ? 'pointer' : 'default' }}
        >
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden>
            <path d="M3 8a5 5 0 1 0 1.5-3.6M3 3v2.5h2.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Reset
        </button>
      </div>
      <div className="flex min-h-[26px] flex-wrap items-center gap-1.5" aria-live="polite">
        {chips.map((c) => (
          <span key={c.key} className="chip">
            {c.label}
            <button type="button" onClick={c.clear} aria-label={`Remove filter ${c.label}`}>
              <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden>
                <path d="M2 2l6 6M8 2L2 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
            </button>
          </span>
        ))}
        <span className="text-xs text-ink-2">
          {chips.length ? (
            <>
              {int(lineCount)} of {int(totalLines)} order lines
            </>
          ) : (
            <>All {int(totalLines)} order lines · Jan 2019 – Aug 19, 2022</>
          )}
        </span>
      </div>
    </section>
  )
}

function MultiSelect<T extends string | number>({
  label,
  options,
  value,
  onToggle,
  onClear,
  format = String,
}: {
  label: string
  options: T[]
  value: T[]
  onToggle: (v: T) => void
  onClear: () => void
  format?: (v: T) => string
}) {
  const badge = value.length === 0 ? undefined : value.length === 1 ? format(value[0]) : `${value.length} selected`
  return (
    <Popover label={label} active={value.length > 0} badge={badge}>
      {() => (
        <fieldset className="flex flex-col">
          <legend className="sr-only">{label}</legend>
          {options.map((o) => (
            <label key={String(o)} className="option">
              <input type="checkbox" checked={value.includes(o)} onChange={() => onToggle(o)} className="accent-[var(--accent)]" />
              {format(o)}
            </label>
          ))}
          <button type="button" className="mt-1 border-t border-line px-2 pt-2 pb-1 text-left text-xs text-ink-2 hover:text-ink" onClick={onClear}>
            Clear ({value.length ? 'show all' : 'all shown'})
          </button>
        </fieldset>
      )}
    </Popover>
  )
}

function Popover({
  label,
  active,
  badge,
  children,
}: {
  label: string
  active: boolean
  badge?: string
  children: (close: () => void) => ReactNode
}) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const btn = useRef<HTMLButtonElement>(null)
  const pid = useId()

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        btn.current?.focus()
      }
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    root.current?.querySelector<HTMLInputElement>('input')?.focus()
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={root} className="relative">
      <button
        ref={btn}
        type="button"
        className="btn"
        data-active={active}
        aria-expanded={open}
        aria-controls={pid}
        onClick={() => setOpen((o) => !o)}
      >
        <span className={clsx(active ? 'text-ink-2' : 'text-ink')}>{label}</span>
        {badge && <span className="max-w-[9rem] truncate font-semibold text-ink">{badge}</span>}
        <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden className={clsx('text-ink-2 transition-transform', open && 'rotate-180')}>
          <path d="M3 4.5l3 3 3-3" stroke="currentColor" strokeWidth="1.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open && (
        <div
          id={pid}
          className="card absolute left-0 top-[calc(100%+6px)] z-40 min-w-[200px] p-1.5 shadow-xl"
          style={{ boxShadow: '0 16px 40px -12px rgba(0,0,0,.35)' }}
        >
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  )
}
