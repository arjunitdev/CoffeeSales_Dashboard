import type { ReactNode } from 'react'

export function Section({ id, eyebrow, title, children, aside }: { id: string; eyebrow: string; title: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="scroll-mt-40 flex flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1 pt-2">
        <div>
          <div className="eyebrow">{eyebrow}</div>
          <h2 id={`${id}-h`} className="mt-0.5 text-lg font-semibold tracking-[-0.01em] text-ink">
            {title}
          </h2>
        </div>
        {aside && <div className="text-xs text-ink-2">{aside}</div>}
      </div>
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">{children}</div>
    </section>
  )
}
