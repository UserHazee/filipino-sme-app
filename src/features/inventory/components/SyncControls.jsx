export default function SyncControls({ counts, isSyncing, isOnline, onSync }) {
  const hasWork = counts.pending > 0 || counts.failed > 0
  const syncDisabled = isSyncing || !isOnline || !hasWork
  const retryDisabled = isSyncing || !isOnline || counts.failed === 0

  return (
    <div className="flex items-center gap-4 text-sm">
      <div className="flex items-center gap-3 flex-1">
        <span className="text-gray-500">
          Pending:{' '}
          <span className="font-semibold text-gray-800">{counts.pending}</span>
        </span>
        <span className="text-gray-300">|</span>
        <span className="text-gray-500">
          Failed:{' '}
          <span className={`font-semibold ${counts.failed > 0 ? 'text-red-600' : 'text-gray-800'}`}>
            {counts.failed}
          </span>
        </span>
      </div>

      <div className="flex items-center gap-2">
        <button
          onClick={onSync}
          disabled={syncDisabled}
          className="px-3 py-1.5 bg-blue-600 text-white text-xs font-medium rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isSyncing ? 'Syncing...' : 'Sync Now'}
        </button>
        <button
          onClick={onSync}
          disabled={retryDisabled}
          className="px-3 py-1.5 bg-red-50 text-red-600 text-xs font-medium rounded-lg hover:bg-red-100 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Retry Failed
        </button>
      </div>
    </div>
  )
}
