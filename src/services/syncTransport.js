import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
)

export class SyncConflictError extends Error {}
export class SyncPermanentError extends Error {}

export async function sendSyncJob(item) {
  if (
    item.baseVersion != null &&
    item.payload?.serverVersion != null &&
    item.baseVersion !== item.payload.serverVersion
  ) {
    throw new SyncConflictError('Version mismatch')
  }
  await new Promise(resolve => setTimeout(resolve, 500))
  console.log(`[sync] ${item.action} ${item.entity} (jobId: ${item.jobId ?? item.id})`)
  return { newVersion: (item.baseVersion ?? 0) + 1 }
}

export async function sendBatchSyncJobs(items) {
  const rawRows = items
    .filter(item => item.entity === 'product' && item.payload)
    .map(item => item.payload)

  // Deduplicate by id — keep highest version per product
  const deduped = Object.values(
    rawRows.reduce((acc, row) => {
      const existing = acc[row.id]
      if (!existing || (row.version ?? 0) > (existing.version ?? 0)) {
        acc[row.id] = row
      }
      return acc
    }, {})
  )

  if (deduped.length > 0) {
    const { error } = await supabase
      .from('products')
      .upsert(deduped, { onConflict: 'id' })

    if (error) throw new SyncPermanentError(error.message)
  }

  return items.map(item => ({
    jobId: item.jobId ?? item.id,
    status: 'ok',
    newVersion: (item.baseVersion ?? 0) + 1,
  }))
}

export async function fetchServerUpdates(lastSyncTimestamp) {
  const { data, error } = await supabase
    .from('inventory')
    .select('*')
    .gt('updatedAt', lastSyncTimestamp)

  if (error) throw error

  return data
}
