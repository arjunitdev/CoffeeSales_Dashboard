import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { TOKENS, type ThemeName, type Tokens } from './tokens.ts'

interface ThemeCtx {
  theme: ThemeName
  tokens: Tokens
  toggle: () => void
  reducedMotion: boolean
}

const Ctx = createContext<ThemeCtx | null>(null)
const mqDark = () => window.matchMedia('(prefers-color-scheme: dark)')
const mqMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)')

function initialTheme(): ThemeName {
  const t = document.documentElement.dataset.theme
  return t === 'dark' || t === 'light' ? t : mqDark().matches ? 'dark' : 'light'
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<ThemeName>(initialTheme)
  const [reducedMotion, setReducedMotion] = useState(() => mqMotion().matches)

  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  // Follow the OS setting until the viewer picks a theme themselves.
  useEffect(() => {
    const dark = mqDark()
    const motion = mqMotion()
    const onDark = (e: MediaQueryListEvent) => {
      if (!localStorage.getItem('theme')) setTheme(e.matches ? 'dark' : 'light')
    }
    const onMotion = (e: MediaQueryListEvent) => setReducedMotion(e.matches)
    dark.addEventListener('change', onDark)
    motion.addEventListener('change', onMotion)
    return () => {
      dark.removeEventListener('change', onDark)
      motion.removeEventListener('change', onMotion)
    }
  }, [])

  const toggle = useCallback(() => {
    setTheme((t) => {
      const next = t === 'dark' ? 'light' : 'dark'
      try {
        localStorage.setItem('theme', next)
      } catch {
        /* private mode */
      }
      return next
    })
  }, [])

  const value = useMemo(() => ({ theme, tokens: TOKENS[theme], toggle, reducedMotion }), [theme, toggle, reducedMotion])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useTheme(): ThemeCtx {
  const v = useContext(Ctx)
  if (!v) throw new Error('useTheme outside ThemeProvider')
  return v
}
