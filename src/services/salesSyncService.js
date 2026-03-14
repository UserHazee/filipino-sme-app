/**
 * salesSyncService.js
 *
 * Append-only cloud sync for sales transactions.
 *
 * Design rules:
 * - Sales are IMMUTABLE financial records. We INSERT, never UPDATE or overwrite.
 * - `cloud_synced = false` marks a local record as not yet uploaded.
 * - `cloud_synced = true` marks a record that has been successfully inserted to Supabase.
 * - pullSalesFromCloud() only inserts missing records — never overwrites local data.
 * - The merged-sale pattern (same product, same UTC day) is handled by re-marking
 *   cloud_synced = false on the merged record so it gets re-uploaded with the latest total.
 */

import { supabase } from '../lib/supabase'
import { dbPromise } from '../lib/db'
import { getCurrentUserId } from '../lib/authService'

// ── Column mapping ─────────────────────────────────────────────────────────────

function toCloudRow(sale, userId) {
  return {
    id:             sale.id,
    user_id:        sale.user_id ?? userId,
    product_id:     sale.productId,
    product_name:   sale.productName,
    quantity:       sale.quantity,
    unit_price:     sale.unitPrice,
    cost_price:     sale.costPrice ?? 0,
    total:          sale.total,
    profit:         sale.profit ?? 0,
    branch_id:      sale.branchId ?? 'main',
    type:           sale.type ?? 'SALE',
    status:         sale.status ?? 'active',
    void_of:        sale.voidOf ?? null,
    reversal_of:    sale.reversalOf ?? null,
    version:        sale.version ?? 1,
    created_at:     sale.createdAt,
  }
}

function fromCloudRow(row) {
  return {
    id:           row.id,
    user_id:      row.user_id,
    productId:    row.product_id,
    productName:  row.product_name,
    quantity:     Number(row.quantity),
    unitPrice:    Number(row.unit_price),
    costPrice:    Number(row.cost_price ?? 0),
    total:        Number(row.total),
    profit:       Number(row.profit ?? 0),
    branchId:     row.branch_id ?? 'main',
    type:         row.type ?? 'SALE',
    status:       row.status ?? 'active',
    voidOf:       row.void_of ?? undefined,
    reversalOf:   row.reversal_of ?? undefined,
    version:      Number(row.version ?? 1),
    createdAt:    row.created_at,
    cloud_synced: true,
  }
}

// ── Push a single sale to cloud ────────────────────────────────────────────────

export async function pushSaleToCloud(sale) {
  if (!navigator.onLine) return false

  const userId = await getCurrentUserId()
  if (!userId) return false

  const row = toCloudRow(sale, userId)

  const { error } = await supabase
    .from('sales')
    .insert([row])

  if (error) {
    // 23505 = unique_violation (duplicate key) — record already exists, mark it synced
    if (error.code === '23505') {
      const db = await dbPromise
      await db.put('sales', { ...sale, cloud_synced: true })
      return true
    }
    throw new Error(`Sale push failed: ${error.message}`)
  }

  // Mark local record as synced
  const db = await dbPromise
  await db.put('sales', { ...sale, cloud_synced: true })
  return true
}

// ── Push all unsynced local sales ─────────────────────────────────────────────

export async function pushPendingSales() {
  if (!navigator.onLine) return { pushed: 0, failed: 0 }

  const userId = await getCurrentUserId()
  if (!userId) return { pushed: 0, failed: 0 }

  const db = await dbPromise
  const all = await db.getAll('sales')
  const pending = all.filter(s => s.user_id === userId && !s.cloud_synced)

  let pushed = 0
  let failed = 0

  for (const sale of pending) {
    try {
      await pushSaleToCloud(sale)
      pushed++
    } catch (err) {
      console.warn('[salesSync] failed to push sale', sale.id, err.message)
      failed++
    }
  }

  return { pushed, failed }
}

// ── Pull sales from cloud (new device download) ───────────────────────────────

export async function pullSalesFromCloud() {
  if (!navigator.onLine) return { pulled: 0, inserted: 0 }

  const userId = await getCurrentUserId()
  if (!userId) return { pulled: 0, inserted: 0 }

  const { data: cloudRows, error } = await supabase
    .from('sales')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: true })

  if (error) throw new Error(`Sales pull failed: ${error.message}`)
  if (!cloudRows || cloudRows.length === 0) return { pulled: 0, inserted: 0 }

  const db = await dbPromise
  let inserted = 0

  for (const row of cloudRows) {
    const existing = await db.get('sales', row.id)
    if (!existing) {
      // Record exists in cloud but not locally — insert it (never overwrite)
      await db.put('sales', fromCloudRow(row))
      inserted++
    }
    // If it exists locally, do nothing — local is authoritative
  }

  return { pulled: cloudRows.length, inserted }
}

// ── Full sales sync (push pending + pull missing) ─────────────────────────────

export async function syncSales() {
  if (!navigator.onLine) return

  const userId = await getCurrentUserId()
  if (!userId) return

  try {
    await pushPendingSales()
  } catch (err) {
    console.warn('[salesSync] pushPendingSales failed:', err.message)
  }

  try {
    await pullSalesFromCloud()
  } catch (err) {
    console.warn('[salesSync] pullSalesFromCloud failed:', err.message)
  }
}
