import { useState, useEffect } from 'react'
import useSyncStatus from '../hooks/useSyncStatus'

function getOnlineStatus() {
  return typeof navigator !== 'undefined' ? navigator.onLine : true
}

const STATUS_CONFIG = {
  offline: { dot: 'bg-red-500',    label: 'Offline'      },
  syncing: { dot: 'bg-yellow-400', label: 'Syncing...'   },
  failed:  { dot: 'bg-blue-500',   label: 'Sync Failed'  },
  synced:  { dot: 'bg-green-500',  label: 'All Synced'   },
  idle:    { dot: 'bg-green-500',  label: 'All Synced'   },
}

export default function SyncIndicator() {
  const syncStatus = useSyncStatus()
  const [isOnline, setIsOnline] = useState(getOnlineStatus)

  useEffect(() => {
    const setOnline  = () => setIsOnline(true)
    const setOffline = () => setIsOnline(false)
    window.addEventListener('online',  setOnline)
    window.addEventListener('offline', setOffline)
    return () => {
      window.removeEventListener('online',  setOnline)
      window.removeEventListener('offline', setOffline)
    }
  }, [])

  const key = !isOnline ? 'offline' : syncStatus
  const { dot, label } = STATUS_CONFIG[key] ?? STATUS_CONFIG.idle

  return (
    <div className="fixed top-4 right-4 z-50 flex items-center gap-2 px-3 py-1.5 bg-white border border-gray-200 rounded-full shadow-sm text-xs font-medium text-gray-700">
      <span className={`w-2 h-2 rounded-full ${dot}`} />
      {label}
    </div>
  )
}
