import { dbPromise } from '../../../lib/db'

const PROCESSING_TTL_MS = 60_000

export async function enqueueSync({ action, entity, payload, baseVersion }) {
  const db = await dbPromise
  await db.add('syncQueue', {
    jobId: crypto.randomUUID(),  // idempotency key for backend deduplication
    action,
    entity,
    payload,
    baseVersion: baseVersion ?? null,
    status: 'pending',
    retryCount: 0,
    createdAt: new Date().toISOString(),
  })
}

export async function getPendingSyncItems() {
  const db = await dbPromise
  const all = await db.getAll('syncQueue')

  // Crash recovery: reset stuck 'processing' items whose TTL has expired
  for (const item of all) {
    if (item.status !== 'processing') continue
    const expired = !item.processingStartedAt ||
      (Date.now() - item.processingStartedAt > PROCESSING_TTL_MS)
    if (expired) {
      await db.put('syncQueue', { ...item, status: 'failed' })
    }
  }

  // Re-read after recovery writes so the returned list is consistent
  const healed = await db.getAll('syncQueue')
  return healed.filter(item => item.status === 'pending' || item.status === 'failed')
}

// Called before syncItem() to claim exclusive ownership of a job.
// Any concurrent processSyncQueue run will skip this item on its next read.
export async function markProcessing(id) {
  const db = await dbPromise
  const item = await db.get('syncQueue', id)
  if (!item) throw new Error(`Sync item ${id} not found`)
  // If already claimed by another run, abort this one's attempt
  if (item.status === 'processing' || item.status === 'synced') {
    throw new Error(`SKIP: item ${id} already claimed (status: ${item.status})`)
  }
  await db.put('syncQueue', { ...item, status: 'processing', processingStartedAt: Date.now() })
}

export async function markSynced(id) {
  const db = await dbPromise
  const item = await db.get('syncQueue', id)
  if (!item) throw new Error(`Sync item ${id} not found`)
  await db.put('syncQueue', { ...item, status: 'synced' })
}

export async function markFailed(id, retryCount) {
  const db = await dbPromise
  const item = await db.get('syncQueue', id)
  if (!item) throw new Error(`Sync item ${id} not found`)
  await db.put('syncQueue', { ...item, status: 'failed', retryCount })
}

export async function markExhausted(id) {
  const db = await dbPromise
  const item = await db.get('syncQueue', id)
  if (!item) throw new Error(`Sync item ${id} not found`)
  await db.put('syncQueue', { ...item, status: 'exhausted' })
}

export async function getSyncCounts() {
  const db = await dbPromise
  const all = await db.getAll('syncQueue')
  return {
    pending: all.filter(item => item.status === 'pending' || item.status === 'processing').length,
    failed:  all.filter(item => item.status === 'failed' || item.status === 'exhausted').length,
  }
}

// Returns a Map<productId, 'pending'|'failed'|'synced'> derived from syncQueue.
// Last queue entry per product wins, so a re-edit correctly shows 'pending'
// even if an earlier entry for the same product is 'synced'.
export async function getSyncStatusByProduct() {
  const db = await dbPromise
  const all = await db.getAll('syncQueue')
  const map = new Map()
  for (const item of all) {
    if (item.entity === 'product' && item.payload?.id) {
      let status = item.status
      if (status === 'exhausted') status = 'failed'
      if (status === 'processing') status = 'pending' // show as pending in UI while in-flight
      map.set(item.payload.id, status)
    }
  }
  return map
}
