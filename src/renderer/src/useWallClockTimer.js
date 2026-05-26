import { useState, useEffect, useRef, useCallback } from 'react'

const TICK_MS = 250

export const MIN_MINUTES = 0.1

export function parseMinutesInput(value, fallback) {
  const normalized = String(value).trim().replace(',', '.')
  const parsed = Number.parseFloat(normalized)
  if (Number.isNaN(parsed) || parsed < MIN_MINUTES) return fallback
  return Math.min(parsed, 999)
}

export function minutesToSeconds(minutes) {
  return Math.max(1, Math.round(minutes * 60))
}

export function formatDurationLabel(minutes) {
  const text = Number.isInteger(minutes) ? String(minutes) : String(minutes)
  return `${text} min`
}

function remainingSeconds(endsAt) {
  return Math.max(0, Math.ceil((endsAt - Date.now()) / 1000))
}

/** Accurate timer based on wall-clock end time (immune to background throttling). */
export function useWallClockTimer(initialSeconds) {
  const [secondsLeft, setSecondsLeft] = useState(initialSeconds)
  const [running, setRunning] = useState(false)
  const endsAtRef = useRef(null)
  const onCompleteRef = useRef(null)
  const completedRef = useRef(false)

  const start = useCallback((durationSeconds) => {
    completedRef.current = false
    endsAtRef.current = Date.now() + durationSeconds * 1000
    setSecondsLeft(durationSeconds)
    setRunning(true)
  }, [])

  const stop = useCallback(() => {
    completedRef.current = false
    endsAtRef.current = null
    setRunning(false)
  }, [])

  const setIdleSeconds = useCallback((durationSeconds) => {
    if (!running) {
      setSecondsLeft(durationSeconds)
    }
  }, [running])

  const setOnComplete = useCallback((handler) => {
    onCompleteRef.current = handler
  }, [])

  useEffect(() => {
    if (!running || endsAtRef.current == null) return undefined

    const tick = () => {
      const remaining = remainingSeconds(endsAtRef.current)
      setSecondsLeft(remaining)

      if (remaining <= 0 && !completedRef.current) {
        completedRef.current = true
        setRunning(false)
        endsAtRef.current = null
        onCompleteRef.current?.()
      }
    }

    tick()
    const intervalId = window.setInterval(tick, TICK_MS)
    const onVisibilityChange = () => tick()
    window.addEventListener('focus', onVisibilityChange)
    document.addEventListener('visibilitychange', onVisibilityChange)

    return () => {
      window.clearInterval(intervalId)
      window.removeEventListener('focus', onVisibilityChange)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [running])

  return {
    secondsLeft,
    running,
    start,
    stop,
    setIdleSeconds,
    setOnComplete
  }
}
