/**
 * productSyncService.js
 *
 * Bidirectional sync for the products store between IndexedDB and Supabase.
 * Conflict resolution: latest updatedAt wins.
 * All operations are fire-and-forget safe — never throws in a way that blocks POS.
 */

import { supabase } from '../lib/supabase'
import { dbPromise } from '../lib/db'
import { getCurrentUserId } from '../lib/authService'

// ── Column mapping ────────────────────────────────────────────────────────────
// Local IndexedDB uses camelCase; Supabase uses snake_case for the required
// schema fields. We map the full local record to cloud columns on push and
// map cloud rows back to local records on pull.

function toCloudRow(product) {
  return {
    id:                product.id,
    user_id:           product.user_id,
    name:              product.name,
    sku:               product.sku               ?? '',
    description:       product.description       ?? '',
    category:          product.category          ?? 'General',
    unit:              product.unit              ?? 'pcs',
    unit_type:         product.unitType          ?? 'piece',
    cost_price:        product.costPrice         ?? 0,
    selling_price:     product.sellingPrice      ?? 0,
    stock:             product.stock             ?? 0,
    low_stock_threshold: product.lowStockThreshold ?? 5,
    branch_id:         product.branchId          ?? 'main',
    supplier_id:       product.supplierId        ?? null,
    image_url:         product.imageUrl          ?? null,
    is_archived:       product.isArchived        ?? false,
    version:           product.version           ?? 1,
    created_at:        product.createdAt,
    updated_at:        product.updatedAt,
  }
}

function fromCloudRow(row) {
  return {
    id:                row.id,
    user_id:           row.user_id,
    name:              row.name,
    sku:               row.sku               ?? '',
    description:       row.description       ?? '',
    category:          row.category          ?? 'General',
    unit:              row.unit              ?? 'pcs',
    unitType:          row.unit_type         ?? 'piece',
    costPrice:         Number(row.cost_price  ?? 0),
    sellingPrice:      Number(row.selling_price ?? 0),
    stock:             Number(row.stock       ?? 0),
    lowStockThreshold: Number(row.low_stock_threshold ?? 5),
    branchId:          row.branch_id         ?? 'main',
    supplierId:        row.supplier_id       ?? null,
    imageUrl:          row.image_url         ?? null,
    isArchived:        row.is_archived       ?? false,
    version:           Number(row.version    ?? 1),
    createdAt:         row.created_at,
    updatedAt:         row.updated_at,
  }
}

// ── Push: local → cloud ───────────────────────────────────────────────────────

export async function pushProductsToCloud(products) {
  if (!navigator.onLine) return { pushed: 0 }
  if (!products || products.length === 0) return { pushed: 0 }

  const rows = products.map(toCloudRow)

  const { error } = await supabase
    .from('products')
    .upsert(rows, { onConflict: 'id' })

  if (error) throw new Error(`Push failed: ${error.message}`)
  return { pushed: rows.length }
}

// ── Pull: cloud → local (merge with latest-updatedAt-wins) ───────────────────

export async function pullProductsFromCloud() {
  if (!navigator.onLine) return { pulled: 0, updated: 0 }

  const userId = await getCurrentUserId()
  if (!userId) return { pulled: 0, updated: 0 }

  const { data: cloudRows, error } = await supabase
    .from('products')
    .select('*')
    .eq('user_id', userId)

  if (error) throw new Error(`Pull failed: ${error.message}`)
  if (!cloudRows || cloudRows.length === 0) return { pulled: 0, updated: 0 }

  const db = await dbPromise
  let updated = 0

  for (const row of cloudRows) {
    const cloudProduct = fromCloudRow(row)
    const local = await db.get('products', cloudProduct.id)

    if (!local) {
      // Product exists in cloud but not locally — write it
      await db.put('products', cloudProduct)
      updated++
    } else {
      // Conflict resolution: latest updatedAt wins
      const cloudTime = new Date(cloudProduct.updatedAt ?? 0).getTime()
      const localTime = new Date(local.updatedAt ?? 0).getTime()

      if (cloudTime > localTime) {
        // Cloud is newer — overwrite local, preserve nothing
        await db.put('products', cloudProduct)
        updated++
      }
      // else: local is newer or equal — push will handle it; do not overwrite
    }
  }

  return { pulled: cloudRows.length, updated }
}

// ── Full sync: push local changes → pull cloud changes ───────────────────────

export async function syncProducts() {
  if (!navigator.onLine) return

  const userId = await getCurrentUserId()
  if (!userId) return

  const db = await dbPromise
  const localProducts = await db.getAll('products')
  const userProducts = localProducts.filter(p => p.user_id === userId)

  try {
    await pushProductsToCloud(userProducts)
  } catch (err) {
    console.warn('[productSync] push failed:', err.message)
    // Push failure is non-fatal — still attempt pull
  }

  try {
    await pullProductsFromCloud()
  } catch (err) {
    console.warn('[productSync] pull failed:', err.message)
  }
}

// ── Single-product push (used after create/update) ───────────────────────────

export async function pushSingleProduct(product) {
  if (!navigator.onLine) return
  try {
    await pushProductsToCloud([product])
  } catch (err) {
    console.warn('[productSync] single push failed:', err.message)
  }
}
