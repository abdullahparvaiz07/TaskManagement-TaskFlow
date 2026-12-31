import { useEffect, useState } from 'react'
import { ThemeContext } from './themeContextObject'

const STORAGE_KEY = 'taskflow-theme'
const VALID_PREFERENCES = ['light', 'dark', 'system']

function getSystemTheme() {
  if (typeof window === 'undefined') return 'light'
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export function ThemeProvider({ children }) {
  const [preference, setPreference] = useState(() => {
    if (typeof window === 'undefined') return 'system'
    const stored = window.localStorage.getItem(STORAGE_KEY)
    return VALID_PREFERENCES.includes(stored) ? stored : 'system'
  })

  const [systemTheme, setSystemTheme] = useState(getSystemTheme)

  // Track OS theme changes dynamically while keeping the stored preference intact.
  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
    const handleChange = (event) => {
      setSystemTheme(event.matches ? 'dark' : 'light')
    }

    mediaQuery.addEventListener('change', handleChange)
    return () => mediaQuery.removeEventListener('change', handleChange)
  }, [])

  const theme = preference === 'system' ? systemTheme : preference

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
    window.localStorage.setItem(STORAGE_KEY, preference)
  }, [preference, theme])

  const setTheme = (nextPreference) => {
    if (VALID_PREFERENCES.includes(nextPreference)) {
      setPreference(nextPreference)
    }
  }

  const toggleTheme = () => {
    setPreference(theme === 'dark' ? 'light' : 'dark')
  }

  return (
    <ThemeContext.Provider value={{ theme, preference, setTheme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  )
}
