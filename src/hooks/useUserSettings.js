import { useCallback, useEffect, useState } from 'react'
import { useAuth } from './useAuth'

const DEFAULT_SETTINGS = {
  emailDigest: true,
  deadlineReminders: true,
  desktopNotifications: false,
}

function getStorageKey(userId) {
  return `taskflow:settings:${userId || 'guest'}`
}

function readStoredSettings(userId) {
  if (typeof window === 'undefined') return DEFAULT_SETTINGS
  try {
    const raw = window.localStorage.getItem(getStorageKey(userId))
    if (!raw) return DEFAULT_SETTINGS
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return DEFAULT_SETTINGS
    return {
      emailDigest:
        typeof parsed.emailDigest === 'boolean'
          ? parsed.emailDigest
          : DEFAULT_SETTINGS.emailDigest,
      deadlineReminders:
        typeof parsed.deadlineReminders === 'boolean'
          ? parsed.deadlineReminders
          : DEFAULT_SETTINGS.deadlineReminders,
      desktopNotifications:
        typeof parsed.desktopNotifications === 'boolean'
          ? parsed.desktopNotifications
          : DEFAULT_SETTINGS.desktopNotifications,
    }
  } catch {
    return DEFAULT_SETTINGS
  }
}

export function useUserSettings() {
  const { user } = useAuth()
  const userId = user?.id ?? null

  const [settings, setSettings] = useState(() => readStoredSettings(userId))

  useEffect(() => {
    Promise.resolve().then(() => {
      setSettings(readStoredSettings(userId))
    })
  }, [userId])

  const updateSetting = useCallback(
    (key, value) => {
      setSettings((prev) => {
        const next = { ...prev, [key]: Boolean(value) }
        if (typeof window !== 'undefined') {
          try {
            window.localStorage.setItem(getStorageKey(userId), JSON.stringify(next))
          } catch {
            // Ignore storage quota errors
          }
        }
        return next
      })
    },
    [userId],
  )

  return {
    settings,
    updateSetting,
  }
}
