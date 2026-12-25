import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { getSettings } from '../api/auth'
import { useAuth } from '../auth/AuthContext'
import type { ThemePreference } from '../types'

type ThemeContextValue = {
  preference: ThemePreference
  resolved: 'light' | 'dark'
  setPreference: (theme: ThemePreference) => void
}

const ThemeContext = createContext<ThemeContextValue | null>(null)
const STORAGE_KEY = 'jt_theme'

function resolveTheme(preference: ThemePreference): 'light' | 'dark' {
  if (preference === 'system') {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  }
  return preference
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const [preference, setPreferenceState] = useState<ThemePreference>(
    () => (localStorage.getItem(STORAGE_KEY) as ThemePreference) || 'system',
  )
  const [resolved, setResolved] = useState<'light' | 'dark'>(() => resolveTheme(preference))

  useEffect(() => {
    if (!user) {
      return
    }
    getSettings()
      .then((settings) => {
        setPreferenceState(settings.theme)
        localStorage.setItem(STORAGE_KEY, settings.theme)
      })
      .catch(() => undefined)
  }, [user])

  useEffect(() => {
    const apply = () => {
      const next = resolveTheme(preference)
      setResolved(next)
      document.documentElement.dataset.theme = next
    }
    apply()
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    media.addEventListener('change', apply)
    return () => media.removeEventListener('change', apply)
  }, [preference])

  const value = useMemo(
    () => ({
      preference,
      resolved,
      setPreference(theme: ThemePreference) {
        setPreferenceState(theme)
        localStorage.setItem(STORAGE_KEY, theme)
      },
    }),
    [preference, resolved],
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme() {
  const context = useContext(ThemeContext)
  if (!context) {
    throw new Error('useTheme must be used within ThemeProvider')
  }
  return context
}
