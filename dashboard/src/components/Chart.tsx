import { useEffect, useRef } from 'react'
import { echarts, type ChartOption } from '../lib/echarts.ts'
import { useTheme } from '../lib/theme.tsx'

interface Props {
  option: ChartOption
  height: number
  /** Accessible summary of what the chart shows. */
  label: string
}

/**
 * Minimal typed ECharts wrapper: one instance per mount, SVG renderer,
 * ResizeObserver for container changes, full option replace on change
 * (options are rebuilt from theme tokens, so a theme switch is just a new option).
 */
export function Chart({ option, height, label }: Props) {
  const el = useRef<HTMLDivElement>(null)
  const chart = useRef<ReturnType<typeof echarts.init> | null>(null)
  const { reducedMotion } = useTheme()

  useEffect(() => {
    const node = el.current
    if (!node) return
    const inst = echarts.init(node, null, { renderer: 'svg' })
    chart.current = inst
    const ro = new ResizeObserver(() => inst.resize())
    ro.observe(node)
    return () => {
      ro.disconnect()
      inst.dispose()
      chart.current = null
    }
  }, [])

  useEffect(() => {
    const defaults = {
      animation: !reducedMotion,
      animationDuration: 450,
      animationDurationUpdate: 350,
      animationEasing: 'cubicOut' as const,
      textStyle: { fontFamily: 'Inter Variable, ui-sans-serif, system-ui, sans-serif' },
    }
    // Options may use ECharts media queries ({ baseOption, media }); defaults go into the base.
    const o = option as { baseOption?: object }
    const full = o.baseOption ? { ...option, baseOption: { ...defaults, ...o.baseOption } } : { ...defaults, ...option }
    chart.current?.setOption(full as ChartOption, { notMerge: true, lazyUpdate: true })
  }, [option, reducedMotion])

  return <div ref={el} role="img" aria-label={label} style={{ height, width: '100%' }} />
}
