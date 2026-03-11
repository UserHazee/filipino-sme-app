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
    ? <span className="inline-flex items-center rounded-md bg-red-500/10 px-2 py-0.5 text-[10px] font-bold text-red-400 ring-1 ring-red-500/20">Voided</span>
    : <span className="inline-flex items-center rounded-md bg-green-500/10 px-2 py-0.5 text-[10px] font-bold text-green-400 ring-1 ring-green-500/20">Active</span>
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
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 bg-black/70"
    >
      <div className="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl p-5 pb-8">
        {/* Header */}
        <div className="flex items-start justify-between mb-5">
          <div>
            <p className="text-[10px] font-semibold tracking-widest uppercase text-slate-500 mb-1">Confirm Action</p>
            <h2 className="text-lg font-bold text-slate-100">Void Expense?</h2>
            <p className="text-xs text-slate-500 mt-1">A reversal entry will be created.</p>
          </div>
          <button
            onClick={onClose}
            className="h-8 w-8 flex items-center justify-center rounded-lg border border-slate-700 text-slate-500 hover:bg-slate-800 hover:text-slate-300 transition text-xs"
          >✕</button>
        </div>

        {/* Expense preview */}
        <div className="rounded-xl border border-slate-800 bg-slate-800/50 px-4 py-3 mb-5">
          <p className="text-sm font-semibold text-slate-100 mb-1">{expense.description ?? expense.productName ?? '—'}</p>
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-slate-500">{formatTime(expense.createdAt)}</span>
            <span className="text-base font-bold text-red-400 tabular-nums">{peso(expense.amount)}</span>
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-2">
          <button
            onClick={onClose}
            className="flex-1 min-h-[44px] px-4 py-2 text-sm font-semibold rounded-xl border border-slate-700 bg-slate-800 text-slate-300 hover:bg-slate-700 transition active:scale-[0.98]"
          >Cancel</button>
          <button
            onClick={handleConfirm}
            disabled={busy}
            className="flex-1 min-h-[44px] px-4 py-2 text-sm font-semibold rounded-xl bg-red-500 text-white hover:bg-red-400 disabled:opacity-40 transition active:scale-[0.98]"
          >
            {busy ? (
              <span className="flex items-center justify-center gap-2">
                <span className="h-3.5 w-3.5 rounded-full border-2 border-red-200/40 border-t-red-100 animate-spin" />
                Voiding…
              </span>
            ) : 'Confirm Void'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ─── Add Expense Form ──────────────────────────────────────────────────────────

function ExpenseForm({ onSubmit, isSubmitting }) {
  const [description, setDescription] = useState('')
  const [amount, setAmount] = useState('')

  async function handleSubmit(e) {
    e.preventDefault()
    const ok = await onSubmit({ description, amount })
    if (ok) { setDescription(''); setAmount('') }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="block text-[10px] font-semibold tracking-widest uppercase text-slate-500 mb-1.5">
          Description <span className="text-red-400">*</span>
        </label>
        <input
          type="text"
          value={description}
          onChange={e => setDescription(e.target.value)}
          required
          placeholder="e.g. Electricity bill"
          className="w-full px-4 py-3 text-sm border border-slate-700 rounded-xl bg-slate-800 text-slate-100 placeholder:text-slate-600 focus:outline-none focus:ring-1 focus:ring-slate-600 focus:border-slate-600 transition-all"
        />
      </div>

      <div>
        <label className="block text-[10px] font-semibold tracking-widest uppercase text-slate-500 mb-1.5">
          Amount (₱) <span className="text-red-400">*</span>
        </label>
        <input
          type="number"
          min={0.01}
          step={0.01}
          value={amount}
          onChange={e => setAmount(e.target.value)}
          required
          placeholder="0.00"
          className="w-full px-4 py-3 text-sm border border-slate-700 rounded-xl bg-slate-800 text-slate-100 placeholder:text-slate-600 focus:outline-none focus:ring-1 focus:ring-slate-600 focus:border-slate-600 transition-all tabular-nums"
        />
      </div>

      <div className="flex gap-2 pt-1">
        <button
          type="button"
          onClick={() => { setDescription(''); setAmount('') }}
          className="min-h-[44px] px-4 py-2 text-sm font-semibold rounded-xl border border-slate-700 bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-slate-200 transition active:scale-[0.98]"
        >Clear</button>
        <button
          type="submit"
          disabled={isSubmitting}
          className="flex-1 min-h-[44px] px-4 py-2 text-sm font-semibold rounded-xl bg-red-500 text-white hover:bg-red-400 disabled:opacity-30 active:scale-[0.98] transition"
        >
          {isSubmitting ? (
            <span className="flex items-center justify-center gap-2">
              <span className="h-3.5 w-3.5 rounded-full border-2 border-red-200/40 border-t-white animate-spin" />
              Saving…
            </span>
          ) : 'Record Expense'}
        </button>
      </div>
    </form>
  )
}

// ─── Add Expense Bottom Sheet (mobile) ────────────────────────────────────────

function AddExpenseSheet({ onSubmit, isSubmitting, onClose }) {
  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end lg:hidden">
      <div
        className="absolute inset-0 bg-black/70"
        onClick={onClose}
      />
      <div className="relative bg-slate-900 border-t border-slate-800 rounded-t-2xl shadow-2xl max-h-[90vh] overflow-y-auto p-5 pb-16">
        {/* Handle */}
        <div className="flex justify-center pb-4">
          <div className="w-10 h-1 rounded-full bg-slate-700" />
        </div>

        <div className="flex items-start justify-between mb-5">
          <div>
            <p className="text-[10px] font-semibold tracking-widest uppercase text-slate-500 mb-1">New Entry</p>
            <h2 className="text-lg font-semibold text-slate-100">Record Expense</h2>
          </div>
          <button
            onClick={onClose}
            className="h-8 w-8 flex items-center justify-center rounded-lg border border-slate-700 text-slate-500 hover:bg-slate-800 hover:text-slate-300 transition text-xs"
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
  )
}

// ─── Expense Card (mobile) ────────────────────────────────────────────────────

function ExpenseCard({ exp, reversal, isVoided, onVoid }) {
  return (
    <li className={`bg-slate-900 border rounded-xl overflow-hidden transition-opacity ${isVoided ? 'opacity-50 border-slate-800/50' : 'border-slate-800'}`}>
      <div className={`h-[2px] ${isVoided ? 'bg-red-500/30' : 'bg-slate-700'}`} />

      <div className="p-4 space-y-3">
        {/* Description + status */}
        <div className="flex items-start justify-between gap-2">
          <p className={`font-semibold text-sm flex-1 min-w-0 leading-snug ${isVoided ? 'line-through text-slate-600' : 'text-slate-100'}`}>
            {exp.description ?? exp.productName ?? '—'}
          </p>
          <StatusBadge voided={isVoided} />
        </div>

        {/* Time + amount */}
        <div className="flex items-end justify-between">
          <div>
            <p className="text-[10px] font-semibold tracking-widest uppercase text-slate-600 mb-1">Time</p>
            <p className="text-xs text-slate-400">{formatTime(exp.createdAt)}</p>
          </div>
          <p className={`text-xl font-bold tabular-nums ${isVoided ? 'line-through text-slate-600' : 'text-red-400'}`}>
            {peso(exp.amount)}
          </p>
        </div>

        {/* Reversal note */}
        {isVoided && reversal && (
          <div className="rounded-lg border border-red-900/40 bg-red-950/20 px-3 py-2 flex items-center justify-between">
            <span className="text-[11px] text-red-400">↳ Voided at {formatTime(reversal.createdAt)}</span>
            <span className="text-[10px] text-red-500 font-bold uppercase tracking-wide">Reversed</span>
          </div>
        )}

        {/* Void action */}
        {!isVoided && (
          <div className="pt-1 border-t border-slate-800">
            <button
              onClick={() => onVoid(exp)}
              className="w-full min-h-[40px] px-4 py-2 text-xs font-semibold text-red-400 rounded-xl border border-red-900/40 bg-red-950/20 hover:bg-red-950/40 active:scale-[0.98] transition uppercase tracking-wide"
            >
              Void Expense
            </button>
          </div>
        )}
      </div>
    </li>
  )
}

// ─── Summary Card (mobile) ────────────────────────────────────────────────────

function SummaryCard({ group }) {
  return (
    <li className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
      <div className="h-[2px] bg-slate-700" />
      <div className="p-4 flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <p className="text-[10px] font-semibold tracking-widest uppercase text-slate-600 mb-1">{group.date}</p>
          <p className="font-semibold text-sm text-slate-100 truncate">{group.description}</p>
          <p className="text-[11px] text-slate-600 mt-1">{group.count} {group.count === 1 ? 'entry' : 'entries'}</p>
        </div>
        <p className={`text-xl font-bold tabular-nums flex-none ${group.totalAmount < 0 ? 'text-red-400' : 'text-slate-100'}`}>
          {peso(group.totalAmount)}
        </p>
      </div>
    </li>
  )
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function ExpensesPage() {
  const [expenses, setExpenses] = useState([])
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [toast, setToast] = useState(null)
  const [view, setView] = useState('detailed')
  const [voidTarget, setVoidTarget] = useState(null)
  const [showSheet, setShowSheet] = useState(false)
  const [categoryFilter, setCategoryFilter] = useState('All')

  function showToast(message, type = 'success') {
    setToast({ message, type })
    setTimeout(() => setToast(null), 3000)
  }

  useEffect(() => { getExpenses().then(setExpenses) }, [])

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

  // ── Derived values ──────────────────────────────────────────────────────────

  const stats = useMemo(() => {
    const today = localToday()
    // Week start (Sunday)
    const now = new Date()
    const weekStart = new Date(now)
    weekStart.setDate(now.getDate() - now.getDay())
    weekStart.setHours(0, 0, 0, 0)
    // Month start
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0)

    const activeExpenses = expenses.filter(e => (e.type ?? 'expense') === 'expense')

    return {
      total: expenses.reduce((s, e) => s + safeNumber(e.amount), 0),
      todayTotal: activeExpenses
        .filter(e => getDateKey(e.createdAt) === today)
        .reduce((s, e) => s + safeNumber(e.amount), 0),
      weekTotal: activeExpenses
        .filter(e => new Date(e.createdAt) >= weekStart)
        .reduce((s, e) => s + safeNumber(e.amount), 0),
      monthTotal: activeExpenses
        .filter(e => new Date(e.createdAt) >= monthStart)
        .reduce((s, e) => s + safeNumber(e.amount), 0),
      unitsPurchased: activeExpenses
        .reduce((s, e) => s + safeNumber(e.quantity), 0),
    }
  }, [expenses])

  const reversalMap = useMemo(() => {
    const map = new Map()
    for (const e of expenses) {
      if (e.type === 'reversal' && e.referenceId) map.set(e.referenceId, e)
    }
    return map
  }, [expenses])

  const summaryGroups = useMemo(() => {
    const map = expenses.reduce((acc, e) => {
      const desc = e.description ?? e.productName ?? '—'
      const date = getDateKey(e.createdAt)
      const key = `${date}||${desc}`
      if (!acc[key]) acc[key] = { date, description: desc, totalAmount: 0, count: 0 }
      acc[key].totalAmount += safeNumber(e.amount)
      acc[key].count += 1
      return acc
    }, {})
    return Object.values(map)
      .filter(g => g.totalAmount !== 0)
      .sort((a, b) => b.date.localeCompare(a.date))
  }, [expenses])

  const displayExpenses = useMemo(() => expenses.filter(e => (e.type ?? 'expense') !== 'reversal'), [expenses])

  // Category filter chips — derived from real descriptions
  const FILTER_CHIPS = ['All', 'Supplies', 'Utilities', 'Transport', 'Food', 'Other']

  const filteredExpenses = useMemo(() => {
    if (categoryFilter === 'All') return displayExpenses
    return displayExpenses.filter(e => {
      const desc = (e.description ?? '').toLowerCase()
      return desc.includes(categoryFilter.toLowerCase())
    })
  }, [displayExpenses, categoryFilter])

  const logPagination = usePagination(filteredExpenses)
  const summaryPagination = usePagination(summaryGroups)

  return (
    <div className="min-h-screen bg-slate-950">
      <div className="mx-auto max-w-screen-sm px-4 py-5 pb-28 space-y-5 lg:max-w-screen-lg">

        {/* ── Header ── */}
        <div className="flex items-start justify-between">
          <div>
            <p className="text-[10px] font-semibold tracking-widest uppercase text-slate-500 mb-0.5">Finance</p>
            <h1 className="text-lg font-semibold text-slate-100 tracking-tight">Expenses</h1>
          </div>
          {/* Desktop: Add Expense button */}
          <button
            onClick={() => setShowSheet(true)}
            className="hidden sm:inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-red-500 text-white text-xs font-semibold hover:bg-red-400 active:scale-[0.97] transition-all"
          >
            <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
              <path d="M8 3v10M3 8h10" />
            </svg>
            Add Expense
          </button>
        </div>

        {/* ── Expense Summary (Today / Week / Month) ── */}
        <div className="grid grid-cols-3 gap-3">
          {[
            { label: "Today",      value: stats.todayTotal  },
            { label: "This Week",  value: stats.weekTotal   },
            { label: "This Month", value: stats.monthTotal  },
          ].map(({ label, value }) => (
            <div key={label} className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col gap-1">
              <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-500 leading-tight">{label}</p>
              <p className="text-lg font-bold tabular-nums text-red-400 leading-tight">
                {peso(value)}
              </p>
            </div>
          ))}
        </div>

        {/* ── Desktop: Record Expense Form ── */}
        <section className="hidden sm:block bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-800">
            <p className="text-[10px] font-semibold tracking-widest uppercase text-slate-500 mb-0.5">New Entry</p>
            <h2 className="text-base font-semibold text-slate-100">Record Expense</h2>
          </div>
          <div className="p-5">
            <ExpenseForm onSubmit={handleSubmit} isSubmitting={isSubmitting} />
          </div>
        </section>

        {/* ── Category Filter Chips ── */}
        <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
          {FILTER_CHIPS.map(chip => (
            <button
              key={chip}
              onClick={() => setCategoryFilter(chip)}
              className={[
                'flex-none px-3 py-1 rounded-full text-xs font-semibold transition-colors whitespace-nowrap',
                categoryFilter === chip
                  ? 'bg-red-500 text-white'
                  : 'bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-slate-300',
              ].join(' ')}
            >
              {chip}
            </button>
          ))}
        </div>

        {/* ── Ledger Header + View Toggle ── */}
        <div>
          <div className="flex items-center gap-3 mb-4">
            <span className="text-[10px] font-semibold tracking-widest uppercase text-slate-500">Ledger</span>
            <div className="flex-1 h-px bg-slate-800" />
            <div className="flex items-center gap-1 p-1 rounded-xl border border-slate-800 bg-slate-900">
              {[
                { key: 'detailed', label: 'Log' },
                { key: 'summary',  label: 'Summary' },
              ].map(({ key, label }) => (
                <button
                  key={key}
                  onClick={() => setView(key)}
                  className={[
                    'px-3 py-1.5 rounded-lg text-[11px] font-semibold tracking-wide transition-all duration-150',
                    view === key
                      ? 'bg-slate-100 text-slate-900 shadow'
                      : 'text-slate-500 hover:text-slate-300',
                  ].join(' ')}
                >{label}</button>
              ))}
            </div>
          </div>

          {/* ════ TRANSACTION LOG ════ */}
          {view === 'detailed' && (
            expenses.length === 0
              ? (
                <div className="py-20 flex flex-col items-center gap-3">
                  <div className="h-12 w-12 rounded-xl border border-slate-800 bg-slate-900 flex items-center justify-center">
                    <span className="text-xl">📋</span>
                  </div>
                  <p className="text-xs text-slate-600">No expenses recorded yet.</p>
                </div>
              ) : (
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

                  <div className="lg:hidden mt-3 bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
                    <Pagination {...logPagination} />
                  </div>

                  {/* Desktop table */}
                  <div className="hidden lg:block bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
                    <table className="w-full text-sm border-collapse">
                      <thead>
                        <tr className="border-b border-slate-800">
                          <th className="px-4 py-3 text-left text-[10px] font-semibold uppercase tracking-widest text-slate-500">Time</th>
                          <th className="px-4 py-3 text-left text-[10px] font-semibold uppercase tracking-widest text-slate-500">Description</th>
                          <th className="px-4 py-3 text-right text-[10px] font-semibold uppercase tracking-widest text-slate-500">Amount</th>
                          <th className="px-4 py-3 text-left text-[10px] font-semibold uppercase tracking-widest text-slate-500">Status</th>
                          <th className="px-4 py-3 text-center text-[10px] font-semibold uppercase tracking-widest text-slate-500">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {logPagination.page.map(exp => {
                          const reversal = reversalMap.get(exp.id)
                          const isVoided = Boolean(reversal)
                          return (
                            <Fragment key={exp.id}>
                              <tr
                                className={`border-b border-slate-800 hover:bg-slate-800/40 transition-colors ${isVoided ? 'opacity-40' : ''}`}
                              >
                                <td className="px-4 py-3 text-[11px] text-slate-500">{formatTime(exp.createdAt)}</td>
                                <td className={`px-4 py-3 font-medium text-sm ${isVoided ? 'line-through text-slate-600' : 'text-slate-100'}`}>
                                  {exp.description ?? exp.productName ?? '—'}
                                </td>
                                <td className={`px-4 py-3 text-right font-bold tabular-nums ${isVoided ? 'line-through text-slate-600' : 'text-red-400'}`}>
                                  {peso(exp.amount)}
                                </td>
                                <td className="px-4 py-3">
                                  <StatusBadge voided={isVoided} />
                                </td>
                                <td className="px-4 py-3 text-center">
                                  {!isVoided && (
                                    <button
                                      onClick={() => setVoidTarget(exp)}
                                      className="inline-flex items-center px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wide text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg hover:bg-red-500/20 active:scale-95 transition-all"
                                    >
                                      Void
                                    </button>
                                  )}
                                </td>
                              </tr>
                              {isVoided && reversal && (
                                <tr key={`${exp.id}-reversal`} className="border-b border-slate-800">
                                  <td className="px-4 py-2 pl-8 text-[11px] text-slate-700">↳ {formatTime(reversal.createdAt)}</td>
                                  <td colSpan={4} className="px-4 py-2 text-[11px] text-slate-700">Reversal entry created</td>
                                </tr>
                              )}
                            </Fragment>
                          )
                        })}
                      </tbody>
                    </table>
                    <div className="border-t border-slate-800">
                      <Pagination {...logPagination} />
                    </div>
                  </div>
                </>
              )
          )}

          {/* ════ DAILY SUMMARY ════ */}
          {view === 'summary' && (
            summaryGroups.length === 0
              ? (
                <div className="py-20 flex flex-col items-center gap-3">
                  <div className="h-12 w-12 rounded-xl border border-slate-800 bg-slate-900 flex items-center justify-center">
                    <span className="text-xl">📊</span>
                  </div>
                  <p className="text-xs text-slate-600">No expenses recorded yet.</p>
                </div>
              ) : (
                <>
                  {/* Mobile cards */}
                  <ul className="lg:hidden space-y-3">
                    {summaryPagination.page.map(g => (
                      <SummaryCard key={`${g.date}||${g.description}`} group={g} />
                    ))}
                  </ul>

                  <div className="lg:hidden mt-3 bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
                    <Pagination {...summaryPagination} />
                  </div>

                  {/* Desktop table */}
                  <div className="hidden lg:block bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
                    <table className="w-full text-sm border-collapse">
                      <thead>
                        <tr className="border-b border-slate-800">
                          <th className="px-4 py-3 text-left text-[10px] font-semibold uppercase tracking-widest text-slate-500">Date</th>
                          <th className="px-4 py-3 text-left text-[10px] font-semibold uppercase tracking-widest text-slate-500">Description</th>
                          <th className="px-4 py-3 text-right text-[10px] font-semibold uppercase tracking-widest text-slate-500">Entries</th>
                          <th className="px-4 py-3 text-right text-[10px] font-semibold uppercase tracking-widest text-slate-500">Net Amount</th>
                        </tr>
                      </thead>
                      <tbody>
                        {summaryPagination.page.map(g => (
                          <tr
                            key={`${g.date}||${g.description}`}
                            className="border-b border-slate-800 hover:bg-slate-800/40 transition-colors"
                          >
                            <td className="px-4 py-3 text-[11px] text-slate-500">{g.date}</td>
                            <td className="px-4 py-3 font-medium text-slate-100">{g.description}</td>
                            <td className="px-4 py-3 text-right text-slate-500 tabular-nums">{g.count}</td>
                            <td className={`px-4 py-3 text-right font-bold tabular-nums ${g.totalAmount < 0 ? 'text-red-400' : 'text-slate-100'}`}>
                              {peso(g.totalAmount)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <div className="border-t border-slate-800">
                      <Pagination {...summaryPagination} />
                    </div>
                  </div>
                </>
              )
          )}
        </div>

        {/* ── Modals & Sheets ── */}
        {showSheet && (
          <AddExpenseSheet
            onSubmit={handleSubmit}
            isSubmitting={isSubmitting}
            onClose={() => setShowSheet(false)}
          />
        )}

        {voidTarget && (
          <VoidModal
            expense={voidTarget}
            onConfirm={handleVoidConfirm}
            onClose={() => setVoidTarget(null)}
          />
        )}

        {/* ── Mobile FAB ── */}
        <button
          onClick={() => setShowSheet(true)}
          className="lg:hidden fixed bottom-24 right-6 z-40 flex items-center justify-center w-14 h-14 rounded-full bg-red-500 text-white shadow-2xl hover:bg-red-400 active:scale-95 transition-all"
          aria-label="Add Expense"
        >
          <span className="text-2xl leading-none font-light">+</span>
        </button>

        {/* ── Toast ── */}
        {toast && (
          <div
            className={[
              'fixed bottom-6 left-1/2 -translate-x-1/2 z-[9999]',
              'flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-2xl text-sm font-semibold border',
              'lg:left-auto lg:right-6 lg:translate-x-0 lg:bottom-8',
              toast.type === 'error'
                ? 'bg-red-950/90 border-red-800/60 text-red-300'
                : 'bg-green-950/90 border-green-800/60 text-green-300',
            ].join(' ')}
          >
            <span>{toast.type === 'error' ? '⚠' : '✓'}</span>
            {toast.message}
          </div>
        )}
      </div>
    </div>
  )
}
