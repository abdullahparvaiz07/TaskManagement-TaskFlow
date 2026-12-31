import { useEffect, useState } from 'react'

export function usePlaygroundTheme(themePreference, onThemeChange) {
  const [local, setLocal] = useState(() => {
    try {
      return ['light', 'dark', 'system'].includes(localStorage.getItem('taskflow-landing-theme'))
        ? localStorage.getItem('taskflow-landing-theme')
        : 'system'
    } catch {
      return 'system'
    }
  })
  const preference = ['light', 'dark', 'system'].includes(themePreference) ? themePreference : local
  const [systemDark, setSystemDark] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches
  )
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const update = (e) => setSystemDark(e.matches)
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])
  const change = (value) => {
    setLocal(value)
    onThemeChange?.(value)
    try {
      localStorage.setItem('taskflow-landing-theme', value)
    } catch {
      /* storage may be unavailable */
    }
  }
  return { preference, change, dark: preference === 'dark' || (preference === 'system' && systemDark) }
}
