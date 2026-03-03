
import { useEffect, useRef } from 'react'
import { processSyncQueue } from '../services/syncEngine'

export default function useSyncEngine() {
  const isRunning = useRef(false)

  useEffect(() => {
    async function runSync() {
      if (isRunning.current) return
      isRunning.current = true
      try {
        await processSyncQueue()
      } finally {
        isRunning.current = false
      }
    }

    if (navigator.onLine) {
      runSync()
    }

    window.addEventListener('online', runSync)
    return () => window.removeEventListener('online', runSync)
  }, [])
}
