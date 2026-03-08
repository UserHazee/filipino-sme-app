import { useState, useEffect, useMemo, Fragment } from 'react'
import { recordExpense, recordReversal, getExpenses } from '../services/expenseService'
import usePagination from '../../../hooks/usePagination'
import Pagination from '../../../components/Pagination'

// ─── Helpers ──────────────────────────────────────────────────────────────────

const safeNumber = (v) => Number(v) || 0

const peso = (v) =>
  `₱${safeNumber(v).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

function formatTime(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleString('en-PH', {
    month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}

function getDateKey(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function localToday() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// ─── Status Badge ──────────────────────────────────────────────────────────────

function StatusBadge({ voided }) {
  return voided
    ? <span className="inline-flex items-center rounded-full bg-red-500/10 px-2 py-0.5 text-[10px] font-bold text-red-400">Voided</span>
    : <span className="inline-flex items-center rounded-full bg-green-500/10 px-2 py-0.5 text-[10px] font-bold text-green-400">Active</span>
}

// ─── Void Modal ───────────────────────────────────────────────────────────────

function VoidModal({ expense, onConfirm, onClose }) {
  const [busy, setBusy] = useState(false)

  async function handleConfirm() {
    setBusy(true)
    await onConfirm(expense)
    setBusy(false)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-sm bg-slate-900 rounded-t-2xl sm:rounded-2xl shadow-lg border border-slate-800 p-5 pb-10 modal-enter">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-lg font-semibold text-white">Void Expense?</h2>
            <p className="text-sm text-slate-400 mt-0.5">A reversal entry will be created.</p>
          </div>
          <button
            onClick={onClose}
            className="h-10 w-10 flex items-center justify-center rounded-full text-slate-400 hover:bg-slate-800 text-base"
          >✕</button>
        </div>

        <div className="space-y-3">
          <div className="rounded-2xl bg-slate-800 px-4 py-3 text-sm">
            <p className="font-semibold text-slate-100">{expense.description ?? expense.productName ?? '—'}</p>
            <p className="text-slate-400 mt-0.5 text-sm">{peso(expense.amount)} · {formatTime(expense.createdAt)}</p>
          </div>

          <div className="flex gap-2">
            <button
              onClick={onClose}
              className="flex-1 min-h-[44px] px-4 py-2 text-sm font-semibold rounded-xl bg-slate-800 text-slate-300 hover:bg-slate-700 transition"
            >Cancel</button>
            <button
              onClick={handleConfirm}
              disabled={busy}
              className="flex-1 min-h-[44px] px-4 py-2 text-sm font-semibold rounded-xl bg-red-500 text-white hover:bg-red-600 disabled:opacity-50 transition active:scale-95"
            >{busy ? 'Voiding…' : 'Confirm Void'}</button>
          </div>
        </div>
      </div>
    </div>
  )
}

// ─── Add Expense Form (shared, used in both sheet and desktop inline) ──────────

function ExpenseForm({ onSubmit, isSubmitting }) {
  const [description, setDescription] = useState('')
  const [amount, setAmount]           = useState('')

  async function handleSubmit(e) {
    e.preventDefault()
    const ok = await onSubmit({ description, amount })
    if (ok) { setDescription(''); setAmount('') }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div>
        <label className="block text-xs text-slate-400 mb-1">
          Description <span className="text-red-500">*</span>
        </label>
        <input
          type="text"
          value={description}
          onChange={e => setDescription(e.target.value)}
          required
          placeholder="e.g. Electricity bill"
          className="w-full px-3 py-2 text-sm border border-slate-700 rounded-xl bg-slate-800 text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
      </div>

      <div>
        <label className="block text-xs text-slate-400 mb-1">
          Amount (₱) <span className="text-red-500">*</span>
        </label>
        <input
          type="number"
          min={0.01}
          step={0.01}
          value={amount}
          onChange={e => setAmount(e.target.value)}
          required
          placeholder="0.00"
          className="w-full px-3 py-2 text-sm border border-slate-700 rounded-xl bg-slate-800 text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 tabular-nums"
        />
      </div>

      <div className="flex gap-2 pt-1">
        <button
          type="button"
          onClick={() => { setDescription(''); setAmount('') }}
          className="min-h-[44px] px-4 py-2 text-sm font-semibold rounded-xl bg-slate-800 text-slate-300 hover:bg-slate-700 transition"
        >Clear</button>
        <button
          type="submit"
          disabled={isSubmitting}
          className="flex-1 min-h-[44px] px-4 py-2 text-sm font-semibold rounded-xl bg-indigo-500 text-white hover:bg-indigo-600 disabled:opacity-50 active:scale-95 transition"
        >{isSubmitting ? 'Saving…' : 'Record Expense'}</button>
      </div>
    </form>
  )
}

// ─── Add Expense Bottom Sheet (mobile) ────────────────────────────────────────

function AddExpenseSheet({ onSubmit, isSubmitting, onClose }) {
  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end lg:hidden">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative bg-slate-900 border-t border-slate-800 rounded-t-2xl shadow-lg max-h-[90vh] overflow-y-auto p-5 pb-16 modal-enter">
        {/* Handle */}
        <div className="flex justify-center pb-4">
          <div className="w-10 h-1 rounded-full bg-slate-700" />
        </div>

        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-white">Record Expense</h2>
            <button
              onClick={onClose}
              className="h-10 w-10 flex items-center justify-center rounded-full text-slate-400 hover:bg-slate-800 text-base"
            >✕</button>
          </div>
          <ExpenseForm
            onSubmit={async (data) => {
              const ok = await onSubmit(data)
              if (ok) onClose()
              return ok
            }}
            isSubmitting={isSubmitting}
          />
        </div>
      </div>
    </div>
  )
}

// ─── Expense Card (mobile) ────────────────────────────────────────────────────

function ExpenseCard({ exp, reversal, isVoided, onVoid }) {
  return (
    <li className={`bg-slate-900 rounded-2xl shadow-lg p-4 border border-slate-800 space-y-3 ${isVoided ? 'opacity-60' : ''}`}>
      {/* Top row: description + status */}
      <div className="flex items-start justify-between gap-2">
        <p className={`font-semibold text-sm text-slate-100 flex-1 min-w-0 leading-snug ${isVoided ? 'line-through text-slate-500' : ''}`}>
          {exp.description ?? exp.productName ?? '—'}
        </p>
        <StatusBadge voided={isVoided} />
      </div>

      {/* Amount + time row */}
      <div className="flex items-end justify-between">
        <div>
          <p className="text-xs text-slate-500">Time</p>
          <p className="text-sm text-slate-300 mt-0.5">{formatTime(exp.createdAt)}</p>
        </div>
        <p className={`text-lg font-semibold tabular-nums ${isVoided ? 'line-through text-slate-500' : 'text-white'}`}>
          {peso(exp.amount)}
        </p>
      </div>

      {/* Reversal sub-row */}
      {isVoided && reversal && (
        <div className="rounded-lg bg-red-500/10 px-3 py-2 flex items-center justify-between">
          <span className="text-xs text-red-400">↳ Voided at {formatTime(reversal.createdAt)}</span>
          <span className="text-xs text-red-400 font-medium">Reversal created</span>
        </div>
      )}

      {/* Void action */}
      {!isVoided && (
        <div className="pt-1 border-t border-slate-800">
          <button
            onClick={() => onVoid(exp)}
            className="w-full min-h-[44px] px-4 py-2 text-sm font-semibold text-white bg-red-500 rounded-xl hover:bg-red-600 active:scale-95 transition"
          >
            Void Expense
          </button>
        </div>
      )}
    </li>
  )
}

// ─── Summary Card (mobile daily summary) ──────────────────────────────────────

function SummaryCard({ group }) {
  return (
    <li className="bg-slate-900 rounded-2xl shadow-lg p-4 border border-slate-800">
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <p className="text-xs text-slate-400">{group.date}</p>
          <p className="font-semibold text-sm text-slate-100 mt-0.5 truncate">{group.description}</p>
          <p className="text-sm text-slate-400 mt-0.5">{group.count} {group.count === 1 ? 'entry' : 'entries'}</p>
        </div>
        <p className={`text-lg font-semibold tabular-nums flex-none ${group.totalAmount < 0 ? 'text-red-400' : 'text-white'}`}>
          {peso(group.totalAmount)}
        </p>
      </div>
    </li>
  )
}

// ─── Table Styles (desktop) ───────────────────────────────────────────────────

const th = { padding: '9px 12px', border: '1px solid #1f2937', background: '#0b1220', color: '#94a3b8', textAlign: 'left', fontSize: 13, fontWeight: 600 }
const td = { padding: '9px 12px', border: '1px solid #1f2937', color: '#cbd5e1', fontSize: 13 }

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function ExpensesPage() {
  const [expenses, setExpenses]       = useState([])
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [toast, setToast]             = useState(null)
  const [view, setView]               = useState('detailed')
  const [voidTarget, setVoidTarget]   = useState(null)
  const [showSheet, setShowSheet]     = useState(false)  // mobile add-expense sheet

  function showToast(message, type = 'success') {
    setToast({ message, type })
    setTimeout(() => setToast(null), 3000)
  }

  useEffect(() => { getExpenses().then(setExpenses) }, [])

  // ── Shared form submit handler — returns true on success (lets sheet close) ──
  async function handleSubmit({ description, amount }) {
    const amt = Number(amount)
    if (!amt || amt <= 0) { showToast('Amount must be greater than 0', 'error'); return false }
    setIsSubmitting(true)
    try {
      const newExp = await recordExpense({ description, amount: amt, branchId: 'main' })
      setExpenses(prev => [newExp, ...prev])
      showToast('Expense recorded.')
      return true
    } catch (err) {
      showToast(err.message, 'error')
      return false
    } finally {
      setIsSubmitting(false)
    }
  }

  // ── Void ──────────────────────────────────────────────────────────────────────
  async function handleVoidConfirm(originalExpense) {
    try {
      const reversal = await recordReversal(originalExpense)
      setExpenses(prev => [reversal, ...prev])
      setVoidTarget(null)
      showToast('Reversal entry created.')
    } catch (err) {
      showToast(err.message, 'error')
    }
  }

  // ── Stats ─────────────────────────────────────────────────────────────────────
  const stats = useMemo(() => {
    const today = localToday()
    return {
      total: expenses.reduce((s, e) => s + safeNumber(e.amount), 0),
      todayTotal: expenses
        .filter(e => getDateKey(e.createdAt) === today)
        .reduce((s, e) => s + safeNumber(e.amount), 0),
      unitsPurchased: expenses
        .filter(e => (e.type ?? 'expense') === 'expense')
        .reduce((s, e) => s + safeNumber(e.quantity), 0),
    }
  }, [expenses])

  // ── Reversal map ──────────────────────────────────────────────────────────────
  const reversalMap = useMemo(() => {
    const map = new Map()
    for (const e of expenses) {
      if (e.type === 'reversal' && e.referenceId) map.set(e.referenceId, e)
    }
    return map
  }, [expenses])

  // ── Daily Summary ─────────────────────────────────────────────────────────────
  const summaryGroups = useMemo(() => {
    const map = expenses.reduce((acc, e) => {
      const desc = e.description ?? e.productName ?? '—'
      const date = getDateKey(e.createdAt)
      const key  = `${date}||${desc}`
      if (!acc[key]) acc[key] = { date, description: desc, totalAmount: 0, count: 0 }
      acc[key].totalAmount += safeNumber(e.amount)
      acc[key].count += 1
      return acc
    }, {})
    return Object.values(map)
      .filter(g => g.totalAmount !== 0)
      .sort((a, b) => b.date.localeCompare(a.date))
  }, [expenses])

  // ── Pagination ────────────────────────────────────────────────────────────────
  const displayExpenses  = useMemo(() => expenses.filter(e => (e.type ?? 'expense') !== 'reversal'), [expenses])
  const logPagination     = usePagination(displayExpenses)
  const summaryPagination = usePagination(summaryGroups)

  return (
    <div className="min-h-screen bg-slate-950">
      <div className="mx-auto max-w-screen-sm px-4 py-4 pb-28 space-y-4">

      {/* ── Page header ── */}
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-xl font-semibold text-white">Expenses</h1>

        {/* Desktop: inline add button */}
        <button
          onClick={() => setShowSheet(true)}
          className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 bg-indigo-500 text-white text-sm font-semibold rounded-xl hover:bg-indigo-600 active:scale-95 transition"
        >
          <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
            <path d="M8 3v10M3 8h10" />
          </svg>
          Add Expense
        </button>
      </div>

      {/* ── Stats cards ── */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {[
          { label: 'Net Total',      value: peso(stats.total),         color: stats.total < 0 ? 'text-red-400' : 'text-slate-100' },
          { label: "Today's Total",  value: peso(stats.todayTotal),    color: stats.todayTotal < 0 ? 'text-red-400' : 'text-slate-100' },
          { label: 'Units Purchased', value: stats.unitsPurchased,     color: 'text-slate-100' },
        ].map(card => (
          <div key={card.label} className="bg-slate-900 border border-slate-800 rounded-2xl shadow-lg p-4">
            <p className="text-xs text-slate-400 mb-1">{card.label}</p>
            <p className={`text-lg font-semibold text-white tabular-nums ${card.color}`}>{card.value}</p>
          </div>
        ))}
      </div>

      {/* ── Desktop: inline Record Expense form ── */}
      <section className="hidden sm:block bg-slate-900 border border-slate-800 rounded-2xl shadow-lg p-5">
        <h2 className="text-lg font-medium text-slate-200 mb-4">Record Expense</h2>
        <ExpenseForm onSubmit={handleSubmit} isSubmitting={isSubmitting} />
      </section>

      {/* ── Ledger header + view toggle ── */}
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-medium text-slate-200">Expense Ledger</h2>
        <div className="flex gap-1">
          {[
            { key: 'detailed', label: 'Log' },
            { key: 'summary',  label: 'Summary' },
          ].map(({ key, label }) => (
            <button
              key={key}
              onClick={() => setView(key)}
              className={[
                'min-h-[36px] rounded-full px-3 py-1 text-xs font-semibold transition',
                view === key
                  ? 'bg-indigo-500 text-white'
                  : 'bg-slate-800 text-slate-400 hover:bg-slate-700',
              ].join(' ')}
            >{label}</button>
          ))}
        </div>
      </div>

      {/* ════════════════ TRANSACTION LOG ════════════════ */}
      {view === 'detailed' && (
        expenses.length === 0
          ? <p className="py-16 text-center text-sm text-slate-400">No expenses recorded yet.</p>
          : (
            <>
              {/* Mobile cards */}
              <ul className="lg:hidden space-y-3">
                {logPagination.page.map(exp => {
                  const reversal = reversalMap.get(exp.id)
                  const isVoided = Boolean(reversal)
                  return (
                    <ExpenseCard
                      key={exp.id}
                      exp={exp}
                      reversal={reversal}
                      isVoided={isVoided}
                      onVoid={setVoidTarget}
                    />
                  )
                })}
              </ul>

              {/* Mobile pagination */}
              <div className="lg:hidden mt-2 rounded-2xl border border-slate-800 bg-slate-900 shadow-lg">
                <Pagination {...logPagination} />
              </div>

              {/* Desktop table */}
              <div className="hidden lg:block overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900 shadow-lg">
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr>
                      <th style={th}>Time</th>
                      <th style={th}>Description</th>
                      <th style={{ ...th, textAlign: 'right' }}>Amount</th>
                      <th style={th}>Status</th>
                      <th style={th}></th>
                    </tr>
                  </thead>
                  <tbody>
                    {logPagination.page.map(exp => {
                      const reversal = reversalMap.get(exp.id)
                      const isVoided = Boolean(reversal)
                      return (
                        <Fragment key={exp.id}>
                          <tr style={{ background: '#0f172a', opacity: isVoided ? 0.5 : 1 }}>
                            <td style={td}>{formatTime(exp.createdAt)}</td>
                            <td style={{ ...td, textDecoration: isVoided ? 'line-through' : 'none', color: isVoided ? '#64748b' : '#cbd5e1' }}>
                              {exp.description ?? exp.productName ?? '—'}
                            </td>
                            <td style={{ ...td, textAlign: 'right', fontWeight: 700, textDecoration: isVoided ? 'line-through' : 'none', color: isVoided ? '#64748b' : '#cbd5e1' }}>
                              {peso(exp.amount)}
                            </td>
                            <td style={td}>
                              {isVoided
                                ? <span style={{ background: 'rgba(248,113,113,0.12)', color: '#f87171', fontSize: 11, padding: '2px 8px', borderRadius: 12, fontWeight: 700 }}>Voided</span>
                                : <span style={{ background: 'rgba(34,197,94,0.12)', color: '#4ade80', fontSize: 11, padding: '2px 8px', borderRadius: 12, fontWeight: 700 }}>Active</span>
                              }
                            </td>
                            <td style={{ ...td, textAlign: 'center' }}>
                              {!isVoided && (
                                <button
                                  onClick={() => setVoidTarget(exp)}
                                  title="Void expense"
                                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8', fontSize: 16, padding: '6px' }}
                                >
                                  🗑
                                </button>
                              )}
                            </td>
                          </tr>
                          {isVoided && (
                            <tr key={`${exp.id}-reversal`} style={{ background: '#0b1220' }}>
                              <td style={{ ...td, paddingLeft: 24, color: '#64748b', fontSize: 12 }}>
                                ↳ Voided at {formatTime(reversal.createdAt)}
                              </td>
                              <td colSpan={4} style={{ ...td, color: '#64748b', fontSize: 12 }}>
                                Reversal entry created
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      )
                    })}
                  </tbody>
                </table>
                <Pagination {...logPagination} />
              </div>
            </>
          )
      )}

      {/* ════════════════ DAILY SUMMARY ════════════════ */}
      {view === 'summary' && (
        summaryGroups.length === 0
          ? <p className="py-16 text-center text-sm text-slate-400">No expenses recorded yet.</p>
          : (
            <>
              {/* Mobile summary cards */}
              <ul className="lg:hidden space-y-3">
                {summaryPagination.page.map(g => (
                  <SummaryCard key={`${g.date}||${g.description}`} group={g} />
                ))}
              </ul>

              {/* Mobile pagination */}
              <div className="lg:hidden mt-2 rounded-2xl border border-slate-800 bg-slate-900 shadow-lg">
                <Pagination {...summaryPagination} />
              </div>

              {/* Desktop table */}
              <div className="hidden lg:block overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900 shadow-lg">
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr>
                      <th style={th}>Date</th>
                      <th style={th}>Description</th>
                      <th style={{ ...th, textAlign: 'right' }}>Entries</th>
                      <th style={{ ...th, textAlign: 'right' }}>Net Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summaryPagination.page.map(g => (
                      <tr key={`${g.date}||${g.description}`} style={{ background: '#0f172a' }}>
                        <td style={td}>{g.date}</td>
                        <td style={td}>{g.description}</td>
                        <td style={{ ...td, textAlign: 'right', color: '#64748b' }}>{g.count}</td>
                        <td style={{ ...td, textAlign: 'right', fontWeight: 700, color: g.totalAmount < 0 ? '#f87171' : '#cbd5e1' }}>
                          {peso(g.totalAmount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <Pagination {...summaryPagination} />
              </div>
            </>
          )
      )}

      {/* ── Mobile: Add Expense bottom sheet ── */}
      {showSheet && (
        <AddExpenseSheet
          onSubmit={handleSubmit}
          isSubmitting={isSubmitting}
          onClose={() => setShowSheet(false)}
        />
      )}

      {/* ── Void Modal ── */}
      {voidTarget && (
        <VoidModal
          expense={voidTarget}
          onConfirm={handleVoidConfirm}
          onClose={() => setVoidTarget(null)}
        />
      )}

      {/* ── Mobile FAB: Add Expense ── */}
      <button
        onClick={() => setShowSheet(true)}
        className="lg:hidden fixed bottom-20 right-6 z-40 flex items-center justify-center w-14 h-14 bg-indigo-500 text-white rounded-full shadow-lg hover:bg-indigo-600 active:scale-95 transition"
        aria-label="Add Expense"
      >
        <span className="text-2xl leading-none">+</span>
      </button>

      {/* ── Toast ── */}
      {toast && (
        <div className={[
          'fixed bottom-6 left-1/2 -translate-x-1/2 z-[9999]',
          'px-5 py-3 rounded-xl shadow-lg text-sm font-semibold text-white',
          'lg:left-auto lg:right-6 lg:translate-x-0',
          toast.type === 'error' ? 'bg-red-600' : 'bg-green-600',
        ].join(' ')}>
          {toast.message}
        </div>
      )}
      </div>
    </div>
  )
}
