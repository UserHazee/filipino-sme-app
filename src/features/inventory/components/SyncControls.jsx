export default function SyncControls({ counts, isSyncing, isOnline, onSync }) {
  const hasWork = counts.pending > 0 || counts.failed > 0
  const syncDisabled = isSyncing || !isOnline || !hasWork
  const retryDisabled = isSyncing || !isOnline || counts.failed === 0

  return (
    <div className="flex items-center gap-4 text-sm">
      <div className="flex items-center gap-3 flex-1 text-slate-400">
        <span>
          Pending:{' '}
          <span className="font-semibold text-white">{counts.pending}</span>
        </span>
        <span className="text-slate-600">|</span>
        <span>
          Failed:{' '}
          <span className={`font-semibold ${counts.failed > 0 ? 'text-red-400' : 'text-white'}`}>
            {counts.failed}
          </span>
        </span>
      </div>

      <div className="flex items-center gap-2">
        <button
          onClick={onSync}
          disabled={syncDisabled}
          className="min-h-[44px] px-4 py-2 bg-indigo-500 text-white text-sm font-semibold rounded-xl hover:bg-indigo-600 active:scale-95 transition disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isSyncing ? 'Syncing...' : 'Sync Now'}
        </button>
        <button
          onClick={onSync}
          disabled={retryDisabled}
          className="min-h-[44px] px-4 py-2 bg-red-500 text-white text-sm font-semibold rounded-xl hover:bg-red-600 active:scale-95 transition disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Retry Failed
        </button>
      </div>
    </div>
  )
}
