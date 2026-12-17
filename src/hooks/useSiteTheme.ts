'use client'

import { useCallback, useEffect, useState } from 'react'

const THEME_STORAGE_KEY = 'lydias-ax-theme'
const THEME_CHANGE_EVENT = 'lydias-ax-theme-change'

const readStoredDarkPreference = (): boolean => {
  if (typeof window === 'undefined') {
    return false
  }
  try {
    return window.localStorage.getItem(THEME_STORAGE_KEY) === 'dark'
  }
  catch {
    return false
  }
}

const applyDarkClass = (isDark: boolean) => {
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('dark', isDark)
  }
}

const useSiteTheme = () => {
  const [isDarkTheme, setIsDarkTheme] = useState(false)

  useEffect(() => {
    const syncFromStorage = () => {
      const storedDark = readStoredDarkPreference()
      setIsDarkTheme(storedDark)
      applyDarkClass(storedDark)
    }

    syncFromStorage()

    window.addEventListener(THEME_CHANGE_EVENT, syncFromStorage)
    window.addEventListener('storage', syncFromStorage)
    return () => {
      window.removeEventListener(THEME_CHANGE_EVENT, syncFromStorage)
      window.removeEventListener('storage', syncFromStorage)
    }
  }, [])

  const toggleTheme = useCallback(() => {
    const nextDark = !readStoredDarkPreference()
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, nextDark ? 'dark' : 'light')
    }
    catch {
      // Ignore storage errors in restricted environments
    }
    setIsDarkTheme(nextDark)
    applyDarkClass(nextDark)
    window.dispatchEvent(new Event(THEME_CHANGE_EVENT))
  }, [])

  return { isDarkTheme, toggleTheme }
}

export default useSiteTheme
