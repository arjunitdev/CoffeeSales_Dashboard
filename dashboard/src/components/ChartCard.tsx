import { useId, useState, type ReactNode } from 'react'
import clsx from 'clsx'

export interface TableSpec {
  columns: string[]
  rows: (string | number)[][]
  /** Columns (by index) that hold numbers: right-aligned, tabular figures. */
  numeric?: number[]
}

interface Props {
  id?: string
  title: string
  subtitle?: ReactNode
  note?: ReactNode
  table?: TableSpec
  className?: string
  children: ReactNode
  /** Extra control rendered next to the Chart/Table switch. */
  actions?: ReactNode
  dim?: boolean
}

/** A figure: takeaway title, unit subtitle, the chart, and its table-view twin. */
export function ChartCard({ id, title, subtitle, note, table, className, children, actions, dim }: Props) {
  const [view, setView] = useState<'chart' | 'table'>('chart')
  const hid = useId()
  return (
    <figure
      id={id}
      aria-labelledby={hid}
      className={clsx('card flex min-w-0 flex-col p-4 sm:p-5 scroll-mt-28', className)}
    >
      <header className="mb-3 flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1 basis-64">
          <h3 id={hid} className="text-[15px] font-semibold leading-snug tracking-[-0.01em] text-ink text-balance">
            {title}
          </h3>
          {subtitle && <p className="mt-1 text-xs leading-relaxed text-ink-2">{subtitle}</p>}
        </div>
        <div className="flex items-center gap-2">
          {actions}
          {table && (
            <div className="seg" role="group" aria-label="View as">
              <button type="button" aria-pressed={view === 'chart'} onClick={() => setView('chart')}>
                Chart
              </button>
              <button type="button" aria-pressed={view === 'table'} onClick={() => setView('table')}>
                Table
              </button>
            </div>
          )}
        </div>
      </header>
      <div className={clsx('min-w-0 flex-1 transition-opacity', dim && 'opacity-50')}>
        {view === 'chart' || !table ? children : <DataTable spec={table} caption={title} />}
      </div>
      {note && <figcaption className="mt-3 text-[11px] leading-relaxed text-ink-2">{note}</figcaption>}
    </figure>
  )
}

export function DataTable({ spec, caption }: { spec: TableSpec; caption: string }) {
  const num = new Set(spec.numeric ?? [])
  return (
    <div className="max-h-[420px] overflow-auto rounded-lg border border-line">
      <table className="w-full border-collapse text-left text-xs">
        <caption className="sr-only">{caption}</caption>
        <thead className="sticky top-0 bg-surface">
          <tr>
            {spec.columns.map((c, i) => (
              <th
                key={c}
                scope="col"
                className={clsx('border-b border-line px-3 py-2 font-medium text-ink-2', num.has(i) && 'text-right')}
              >
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {spec.rows.map((r, ri) => (
            <tr key={ri} className="border-b border-line last:border-0 hover:bg-wash">
              {r.map((v, i) => (
                <td key={i} className={clsx('px-3 py-1.5 text-ink', num.has(i) && 'text-right tabular-nums')}>
                  {v}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function Empty({ height }: { height: number }) {
  return (
    <div className="grid place-items-center text-sm text-ink-2" style={{ height }}>
      No orders match these filters.
    </div>
  )
}
