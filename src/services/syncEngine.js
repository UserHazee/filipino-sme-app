import {
  getPendingSyncItems,
  markProcessing,
  markSynced,
  markFailed,
  markExhausted,
} from '../features/inventory/services/syncService'
import { updateProductVersion } from '../features/inventory/services/productService'
import { sendSyncJob, sendBatchSyncJobs, SyncConflictError, SyncPermanentError } from './syncTransport'

const MAX_RETRIES = 5
const BASE_DELAY_MS = 1000
const MAX_BACKOFF_MS = 30000
const BATCH_SIZE = 5

// Module-level lock — prevents concurrent processSyncQueue() runs
// regardless of which caller invokes it (hook, button, auto-sync effect).
let isRunning = false

let listeners = []

export function subscribeToSync(listener) {
  listeners.push(listener)
  return () => {
    listeners = listeners.filter(l => l !== listener)
  }
}

function notify(payload) {
  listeners.forEach(l => l(payload))
}

function backoffDelay(retryCount) {
  const count = Math.max(0, Number.isFinite(retryCount) ? retryCount : 0)
  const exponential = BASE_DELAY_MS * Math.pow(2, count)
  const jitter = Math.random() * BASE_DELAY_MS
  return Math.min(exponential + jitter, MAX_BACKOFF_MS)
}

async function reconcileEntityVersion(item, newVersion) {
  await updateProductVersion(item.payload?.id, newVersion)
  console.log(`[sync] Reconciled entity ${item.payload?.id} to version ${newVersion}`)
}

export async function processSyncQueue() {
  // Same-tab concurrency guard — still required independent of Web Locks.
  if (isRunning) {
    console.log('[sync] Already running, skipping concurrent call.')
    return
  }

  // Cross-tab distributed lock via Web Locks API.
  // Only one tab may execute runSync() at a time.
  // Falls back to direct call if Web Locks is unavailable.
  if ('locks' in navigator) {
    return navigator.locks.request('inventory-sync-lock', async () => {
      return runSync()
    })
  } else {
    return runSync()
  }
}

async function runSync() {
  isRunning = true
  let anyFailed = false

  try {
    const pending = await getPendingSyncItems()

    if (!pending.length) {
      notify({ status: 'idle' })
      return
    }

    notify({ status: 'syncing' })

    for (let i = 0; i < pending.length; i += BATCH_SIZE) {
      if (!navigator.onLine) {
        console.warn('[sync] Network lost during processing. Aborting queue.')
        notify({ status: 'failed' })
        return
      }

      const batch = pending.slice(i, i + BATCH_SIZE)

      // Per-item pre-flight: exhaust over-retried items, apply backoff, claim ownership.
      const claimedBatch = []
      for (const item of batch) {
        const retryCount = Math.max(0, Number.isFinite(item.retryCount) ? item.retryCount : 0)
        const nextRetryCount = retryCount + 1

        if (retryCount >= MAX_RETRIES) {
          console.warn(`[sync] Item ${item.id} exceeded max retries. Marking exhausted.`)
          await markExhausted(item.id)
          anyFailed = true
          continue
        }

        if (retryCount > 0) {
          const delay = backoffDelay(retryCount)
          console.log(`[sync] Retrying item ${item.id} (attempt ${retryCount + 1}), waiting ${Math.round(delay)}ms`)
          await new Promise(resolve => setTimeout(resolve, delay))
        }

        try {
          await markProcessing(item.id)
        } catch (claimErr) {
          if (claimErr.message.startsWith('SKIP')) {
            console.log(`[sync] Skipping item ${item.id}: ${claimErr.message}`)
            continue
          }
          throw claimErr
        }

        claimedBatch.push({ item, nextRetryCount })
      }

      if (!claimedBatch.length) continue

      // Send claimed items as a single batch request.
      let results
      try {
        results = await sendBatchSyncJobs(claimedBatch.map(({ item }) => item))
      } catch (err) {
        // Transient transport-level failure — mark all claimed items failed.
        console.error('[sync] Batch transport error:', err)
        for (const { item, nextRetryCount } of claimedBatch) {
          await markFailed(item.id, nextRetryCount)
          anyFailed = true
        }
        continue
      }

      // Build a lookup so results can be matched back to items by jobId.
      const resultMap = new Map(results.map(r => [r.jobId, r]))

      for (const { item, nextRetryCount } of claimedBatch) {
        const result = resultMap.get(item.jobId ?? item.id)

        if (!result || result.status === 'permanent') {
          console.error(`[sync] Permanent error on item ${item.id}`)
          await markExhausted(item.id)
          anyFailed = true
          continue
        }

        if (result.status === 'conflict') {
          console.warn(`[sync] Conflict on item ${item.id}`)
          await markFailed(item.id, nextRetryCount)
          anyFailed = true
          continue
        }

        // status === 'ok'
        await reconcileEntityVersion(item, result.newVersion)
        await markSynced(item.id)
      }
    }

    notify({ status: anyFailed ? 'failed' : 'synced' })
  } catch (err) {
    console.error('[sync] Queue processing failed:', err)
    notify({ status: 'failed' })
  } finally {
    // Always release the same-tab lock.
    isRunning = false
  }
}
