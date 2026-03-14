/**
 * expenseSyncService.js
 *
 * Bidirectional cloud sync for expense records.
 *
 * Strategy:
 * - Expenses use upsert() — they can be corrected/voided and the cloud should
 *   reflect the latest state.
 * - Conflict resolution: latest updatedAt wins on pull.
 * - cloud_synced flag tracks whether the local record has been uploaded.
 * - All operations are offline-safe and fire-and-forget from the caller's perspective.
 */

import { supabase } from '../lib/supabase'
import { dbPromise } from '../lib/db'
import { getCurrentUserId } from '../lib/authService'

// ── Column mapping ─────────────────────────────────────────────────────────────

function toCloudRow(expense, userId) {
  return {
    id:           expense.id,
    user_id:      expense.user_id ?? userId,
    type:         expense.type ?? 'expense',
    description:  expense.description ?? '',
    amount:       expense.amount ?? 0,
    branch_id:    expense.branchId ?? 'main',
    reference_id: expense.referenceId ?? null,
    product_id:   expense.productId ?? null,
    product_name: expense.productName ?? null,
    quantity:     expense.quantity ?? null,
    version:      expense.version ?? 1,
    created_at:   expense.createdAt,
    updated_at:   expense.updatedAt ?? expense.createdAt,
  }
}

function fromCloudRow(row) {
  return {
    id:           row.id,
    user_id:      row.user_id,
    type:         row.type ?? 'expense',
    description:  row.description ?? '',
    amount:       Number(row.amount ?? 0),
    branchId:     row.branch_id ?? 'main',
    referenceId:  row.reference_id ?? undefined,
    productId:    row.product_id ?? undefined,
    productName:  row.product_name ?? undefined,
    quantity:     row.quantity != null ? Number(row.quantity) : undefined,
    version:      Number(row.version ?? 1),
    createdAt:    row.created_at,
    updatedAt:    row.updated_at ?? row.created_at,
    cloud_synced: true,
  }
}

// ── Push a single expense to cloud ────────────────────────────────────────────

export async function pushExpenseToCloud(expense) {
  if (!navigator.onLine) return false

  const userId = await getCurrentUserId()
  if (!userId) return false

  const row = toCloudRow(expense, userId)

  const { error } = await supabase
    .from('expenses')
    .upsert([row], { onConflict: 'id' })

  if (error) throw new Error(`Expense push failed: ${error.message}`)

  const db = await dbPromise
  await db.put('expenses', { ...expense, cloud_synced: true })
  return true
}

// ── Push all unsynced local expenses ──────────────────────────────────────────

export async function pushPendingExpenses() {
  if (!navigator.onLine) return { pushed: 0, failed: 0 }

  const userId = await getCurrentUserId()
  if (!userId) return { pushed: 0, failed: 0 }

  const db = await dbPromise
  const all = await db.getAll('expenses')
  const pending = all.filter(e => e.user_id === userId && !e.cloud_synced)

  let pushed = 0
  let failed = 0

  for (const expense of pending) {
    try {
      await pushExpenseToCloud(expense)
      pushed++
    } catch (err) {
      console.warn('[expenseSync] failed to push expense', expense.id, err.message)
      failed++
    }
  }

  return { pushed, failed }
}

// ── Pull expenses from cloud (merge with latest-updatedAt-wins) ───────────────

export async function pullExpensesFromCloud() {
  if (!navigator.onLine) return { pulled: 0, updated: 0 }

  const userId = await getCurrentUserId()
  if (!userId) return { pulled: 0, updated: 0 }

  const { data: cloudRows, error } = await supabase
    .from('expenses')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: true })

  if (error) throw new Error(`Expenses pull failed: ${error.message}`)
  if (!cloudRows || cloudRows.length === 0) return { pulled: 0, updated: 0 }

  const db = await dbPromise
  let updated = 0

  for (const row of cloudRows) {
    const cloudExpense = fromCloudRow(row)
    const local = await db.get('expenses', cloudExpense.id)

    if (!local) {
      // Missing locally — insert from cloud
      await db.put('expenses', cloudExpense)
      updated++
    } else {
      // Conflict resolution: latest updatedAt wins
      const cloudTime = new Date(cloudExpense.updatedAt ?? cloudExpense.createdAt ?? 0).getTime()
      const localTime = new Date(local.updatedAt ?? local.createdAt ?? 0).getTime()

      if (cloudTime > localTime) {
        await db.put('expenses', cloudExpense)
        updated++
      }
      // local is same age or newer — push already handled it
    }
  }

  return { pulled: cloudRows.length, updated }
}

// ── Full expense sync (push pending + pull missing/newer) ─────────────────────

export async function syncExpenses() {
  if (!navigator.onLine) return

  const userId = await getCurrentUserId()
  if (!userId) return

  try {
    await pushPendingExpenses()
  } catch (err) {
    console.warn('[expenseSync] pushPendingExpenses failed:', err.message)
  }

  try {
    await pullExpensesFromCloud()
  } catch (err) {
    console.warn('[expenseSync] pullExpensesFromCloud failed:', err.message)
  }
}
