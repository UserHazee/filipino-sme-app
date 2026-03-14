import { dbPromise } from '../../../lib/db'
import { enqueueSync } from '../../inventory/services/syncService'
import { getCurrentUserId } from '../../../lib/authService'
import { pushExpenseToCloud } from '../../../services/expenseSyncService'

function safeAmount(v) { return Number(v) || 0 }

export async function recordExpense({ description, amount, branchId }) {
  if (!amount || amount <= 0) throw new Error('Amount must be greater than 0')

  const db = await dbPromise
  const userId = await getCurrentUserId()
  const now = new Date().toISOString()

  const expense = {
    id: crypto.randomUUID(),
    type: 'expense',
    description,
    amount,
    branchId,
    user_id: userId,
    cloud_synced: false,
    createdAt: now,
    updatedAt: now,
    version: 1,
  }

  await db.put('expenses', expense)
  await enqueueSync({ action: 'CREATE', entity: 'EXPENSE', payload: expense, baseVersion: 1 })

  // Fire-and-forget — never blocks the UI
  pushExpenseToCloud(expense).catch(err => console.warn('[expenseSync] push failed:', err.message))

  return expense
}

export async function recordReversal(originalExpense) {
  const db = await dbPromise
  const userId = await getCurrentUserId()
  const now = new Date().toISOString()

  const reversal = {
    id: crypto.randomUUID(),
    type: 'reversal',
    referenceId: originalExpense.id,
    description: `VOID: ${originalExpense.description ?? originalExpense.productName ?? ''}`,
    amount: -Math.abs(safeAmount(originalExpense.amount)),
    branchId: originalExpense.branchId ?? 'main',
    user_id: userId,
    cloud_synced: false,
    createdAt: now,
    updatedAt: now,
    version: 1,
  }

  await db.put('expenses', reversal)
  await enqueueSync({ action: 'CREATE', entity: 'EXPENSE', payload: reversal, baseVersion: 1 })

  // Fire-and-forget
  pushExpenseToCloud(reversal).catch(err => console.warn('[expenseSync] reversal push failed:', err.message))

  return reversal
}

export async function getExpenses({ branchId } = {}) {
  const db = await dbPromise
  const userId = await getCurrentUserId()
  let expenses = await db.getAll('expenses')

  // Migrate legacy records that predate user_id
  if (userId) {
    const toMigrate = expenses.filter(e => !e.user_id)
    for (const e of toMigrate) {
      await db.put('expenses', { ...e, user_id: userId })
    }
    expenses = expenses.map(e => e.user_id ? e : { ...e, user_id: userId })
    expenses = expenses.filter(e => e.user_id === userId)
  }

  if (branchId) {
    expenses = expenses.filter(e => e.branchId === branchId)
  }

  return expenses.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
}
