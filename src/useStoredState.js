import { useCallback, useEffect, useState } from 'react'

function read(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback
  } catch {
    return fallback
  }
}

// useState that survives a reload and stays in sync between open tabs.
export function useStoredState(key, fallback) {
  const [value, setValue] = useState(() => read(key, fallback))

  useEffect(() => {
    const sync = (event) => {
      if (event.key === key || event.key === null) setValue(read(key, fallback))
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [key, fallback])

  // Returns false when the browser refuses to store data.
  const save = useCallback((next) => {
    try {
      localStorage.setItem(key, JSON.stringify(next))
    } catch {
      return false
    }
    setValue(next)
    return true
  }, [key])

  const readLatest = useCallback(() => read(key, fallback), [key, fallback])

  return [value, save, readLatest]
}
