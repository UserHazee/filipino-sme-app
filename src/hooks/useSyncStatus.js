import { useEffect, useState } from 'react'
import { subscribeToSync } from '../services/syncEngine'

export default function useSyncStatus() {
  const [status, setStatus] = useState(
    navigator.onLine ? 'idle' : 'offline'
  )

  useEffect(() => {
    const unsubscribe = subscribeToSync(({ status }) => {
      setStatus(status)
    })

    function handleOnline() {
      setStatus('idle')
    }

    function handleOffline() {
      setStatus('offline')
    }

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)

    return () => {
      unsubscribe()
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  return status
}