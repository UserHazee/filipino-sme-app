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
  await new Promise(resolve => setTimeout(resolve, 500))
  return items.map(item => {
    const hasConflict =
      item.baseVersion != null &&
      item.payload?.serverVersion != null &&
      item.baseVersion !== item.payload.serverVersion
    if (hasConflict) {
      return { jobId: item.jobId ?? item.id, status: 'conflict' }
    }
    return {
      jobId: item.jobId ?? item.id,
      status: 'ok',
      newVersion: (item.baseVersion ?? 0) + 1,
    }
  })
}
