// Chart tokens from the dataviz reference palette (validated with validate_palette.js:
// slots 1-3 pass all-pairs CVD in light and dark; light orange/aqua sit under 3:1,
// so every chart that uses them has direct labels and a table view).
export type ThemeName = 'light' | 'dark'

export interface Tokens {
  surface: string
  page: string
  ink: string
  ink2: string
  grid: string
  axis: string
  border: string
  /** categorical slots 1..8 */
  series: string[]
  /** sequential blue 100..700 */
  seq: string[]
  deemph: string
  good: string
  bad: string
  tooltipBg: string
}

const SEQ = ['#cce3fd', '#b6d5f8', '#9dc8f7', '#84b9f3', '#6aabf1', '#519ced', '#338ced', '#257de0', '#2370cd', '#1b64be', '#1757ac', '#0f4a96', '#0e3d7e']

export const TOKENS: Record<ThemeName, Tokens> = {
  light: {
    surface: '#ffffff',
    page: '#f9f9f9',
    ink: '#191919',
    ink2: '#666666',
    grid: '#e7e7e7',
    axis: '#c2c2c2',
    border: 'rgba(11,11,11,0.10)',
    series: ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'],
    seq: SEQ,
    deemph: '#c9c9c9',
    good: '#006c10',
    bad: '#c62f30',
    tooltipBg: '#ffffff',
  },
  dark: {
    surface: '#191919',
    page: '#0b0b0b',
    ink: '#efefef',
    ink2: '#9c9c9c',
    grid: '#303030',
    axis: '#474747',
    border: 'rgba(255,255,255,0.10)',
    series: ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263'],
    seq: SEQ,
    deemph: '#4a4a4a',
    good: '#53c556',
    bad: '#eb6263',
    tooltipBg: '#222222',
  },
}

/** White or near-black label for text set inside a fill, by the fill's luminance. */
export function inkOn(hex: string): string {
  const n = parseInt(hex.slice(1), 16)
  const lin = (c: number) => {
    const s = c / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  }
  const L = 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255)
  return (1.05) / (L + 0.05) >= (L + 0.05) / 0.0548 ? '#ffffff' : '#0b0b0b'
}
