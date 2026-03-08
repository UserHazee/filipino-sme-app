/**
 * Builds a unified, time-sorted ledger from raw sales and expenses arrays.
 * Does NOT touch IndexedDB, Supabase, or any sync system.
 *
 * Ledger entry shape:
 *   { id, timestamp, type, amount, description, referenceId, raw }
 *
 * types:
 *   'sale'             – normal SALE record
 *   'sale_void'        – VOID record (negative qty/total)
 *   'sale_reversal'    – full reversal of a sale (type:'reversal' in sales store)
 *   'expense'          – normal expense
 *   'expense_reversal' – voided expense (type:'reversal' in expenses store)
 */
export function buildLedger({ sales = [], expenses = [] }) {
  const ledger = []

  for (const s of sales) {
    const saleType = s.type ?? 'SALE'
    let type
    if (saleType === 'VOID') type = 'sale_void'
    else if (saleType === 'reversal') type = 'sale_reversal'
    else type = 'sale'

    ledger.push({
      id: s.id,
      timestamp: s.createdAt ?? null,
      type,
      amount: Number(s.total) || 0,
      description: s.productName ?? null,
      referenceId: s.voidOf ?? s.reversalOf ?? null,
      raw: s,
    })
  }

  for (const e of expenses) {
    ledger.push({
      id: e.id,
      timestamp: e.createdAt ?? null,
      type: e.type === 'reversal' ? 'expense_reversal' : 'expense',
      amount: Number(e.amount) || 0,
      description: e.description ?? null,
      referenceId: e.referenceId ?? null,
      raw: e,
    })
  }

  return ledger.sort((a, b) => {
    if (!a.timestamp) return 1
    if (!b.timestamp) return -1
    return new Date(b.timestamp) - new Date(a.timestamp)
  })
}

/**
 * Pre-built filters for common report queries.
 * All operate on the array returned by buildLedger().
 */
export const ledger = {
  sales:            (l) => l.filter(e => e.type === 'sale'),
  voids:            (l) => l.filter(e => e.type === 'sale_void'),
  saleReversals:    (l) => l.filter(e => e.type === 'sale_reversal'),
  expenses:         (l) => l.filter(e => e.type === 'expense'),
  expenseReversals: (l) => l.filter(e => e.type === 'expense_reversal'),

  /** Net revenue: sum of sales only (voids/reversals are separate negative entries) */
  revenue: (l) => ledger.sales(l).reduce((sum, e) => sum + e.amount, 0),

  /** Net expenses: sum of expense + expense_reversal amounts (reversals are negative, so they cancel) */
  netExpenses: (l) =>
    l.filter(e => e.type === 'expense' || e.type === 'expense_reversal')
     .reduce((sum, e) => sum + e.amount, 0),

  /** Absolute value of all voided sale revenue */
  voidedRevenue: (l) =>
    ledger.voids(l).reduce((sum, e) => sum + Math.abs(e.amount), 0),

  /** Filter to a date range (inclusive). Pass Date objects or ISO strings. */
  inRange: (l, start, end) => {
    const s = new Date(start)
    const e = new Date(end)
    e.setHours(23, 59, 59, 999)
    return l.filter(entry => {
      if (!entry.timestamp) return false
      const d = new Date(entry.timestamp)
      return d >= s && d <= e
    })
  },
}
