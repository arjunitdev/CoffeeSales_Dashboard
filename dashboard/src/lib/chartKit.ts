// Shared option fragments so every chart has the same quiet anatomy:
// hairline solid grid, recessive axes, text in text inks, 4px rounded bar ends.
import type { Tokens } from './tokens.ts'

export const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string)

export const BAR_MAX = 24
export const RADIUS_UP = [4, 4, 0, 0]
export const RADIUS_RIGHT = [0, 4, 4, 0]

export function tooltip(t: Tokens, extra: Record<string, unknown> = {}) {
  return {
    backgroundColor: t.tooltipBg,
    borderColor: t.border,
    borderWidth: 1,
    padding: [8, 12],
    textStyle: { color: t.ink, fontSize: 12 },
    extraCssText: 'border-radius:10px;box-shadow:0 10px 30px -10px rgba(0,0,0,.35);',
    confine: true,
    ...extra,
  }
}

/** Tooltip header line (secondary ink). */
export const tipHead = (t: Tokens, text: string) =>
  `<div style="color:${t.ink2};font-size:11px;margin-bottom:4px">${esc(text)}</div>`

/** Value-first tooltip row keyed by a short line of the series colour. */
export function tipRow(t: Tokens, color: string, value: string, name: string, dashed = false) {
  const key = dashed
    ? `<span style="width:12px;border-top:2px dashed ${color};display:inline-block"></span>`
    : `<span style="width:12px;height:2px;border-radius:1px;background:${color};display:inline-block"></span>`
  return `<div style="display:flex;align-items:center;gap:8px;line-height:20px">${key}<b style="color:${t.ink};font-weight:600">${esc(value)}</b><span style="color:${t.ink2}">${esc(name)}</span></div>`
}

export function valueAxis(t: Tokens, formatter: (v: number) => string, extra: Record<string, unknown> = {}) {
  return {
    type: 'value',
    axisLine: { show: false },
    axisTick: { show: false },
    splitLine: { lineStyle: { color: t.grid, width: 1, type: 'solid' } },
    axisLabel: { color: t.ink2, fontSize: 11, formatter },
    ...extra,
  }
}

export function categoryAxis(t: Tokens, data: string[], extra: Record<string, unknown> = {}) {
  return {
    type: 'category',
    data,
    axisLine: { lineStyle: { color: t.axis, width: 1 } },
    axisTick: { show: false },
    axisLabel: { color: t.ink2, fontSize: 11 },
    ...extra,
  }
}

export function legend(t: Tokens, extra: Record<string, unknown> = {}) {
  return {
    top: 0,
    left: 0,
    itemWidth: 12,
    itemHeight: 8,
    itemGap: 16,
    textStyle: { color: t.ink2, fontSize: 12 },
    inactiveColor: t.deemph,
    ...extra,
  }
}
