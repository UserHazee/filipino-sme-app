import { supabase } from '../lib/supabase'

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

// Map camelCase local product object → snake_case Supabase columns
function productToCloudRow(p) {
  return {
    id:                  p.id,
    user_id:             p.user_id,
    name:                p.name              ?? '',
    sku:                 p.sku               ?? '',
    description:         p.description       ?? '',
    category:            p.category          ?? 'General',
    unit:                p.unit              ?? 'pcs',
    unit_type:           p.unitType          ?? 'piece',
    cost_price:          p.costPrice         ?? 0,
    selling_price:       p.sellingPrice      ?? 0,
    stock:               p.stock             ?? 0,
    low_stock_threshold: p.lowStockThreshold ?? 5,
    branch_id:           p.branchId          ?? 'main',
    supplier_id:         p.supplierId        ?? null,
    image_url:           p.imageUrl          ?? null,
    is_archived:         p.isArchived        ?? false,
    version:             p.version           ?? 1,
    created_at:          p.createdAt,
    updated_at:          p.updatedAt,
  }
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
    const cloudRows = deduped.map(productToCloudRow)
    const { error } = await supabase
      .from('products')
      .upsert(cloudRows, { onConflict: 'id' })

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
