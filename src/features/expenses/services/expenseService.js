import { dbPromise } from '../../../lib/db'
import { enqueueSync } from '../../inventory/services/syncService'

function safeAmount(v) { return Number(v) || 0 }

export async function recordExpense({ description, amount, branchId }) {
  if (!amount || amount <= 0) throw new Error('Amount must be greater than 0')

  const db = await dbPromise

  const expense = {
    id: crypto.randomUUID(),
    type: 'expense',
    description,
    amount,
    branchId,
    createdAt: new Date().toISOString(),
    version: 1,
  }

  await db.put('expenses', expense)
  await enqueueSync({ action: 'CREATE', entity: 'EXPENSE', payload: expense, baseVersion: 1 })

  return expense
}

export async function recordReversal(originalExpense) {
  const db = await dbPromise

  const reversal = {
    id: crypto.randomUUID(),
    type: 'reversal',
    referenceId: originalExpense.id,
    description: `VOID: ${originalExpense.description ?? originalExpense.productName ?? ''}`,
    amount: -Math.abs(safeAmount(originalExpense.amount)),
    branchId: originalExpense.branchId ?? 'main',
    createdAt: new Date().toISOString(),
    version: 1,
  }

  await db.put('expenses', reversal)
  await enqueueSync({ action: 'CREATE', entity: 'EXPENSE', payload: reversal, baseVersion: 1 })

  return reversal
}

export async function getExpenses({ branchId } = {}) {
  const db = await dbPromise
  let expenses = await db.getAll('expenses')

  if (branchId) {
    expenses = expenses.filter(e => e.branchId === branchId)
  }

  return expenses.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
}
