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
    ? <span className="inline-flex items-center rounded-md bg-red-400/10 px-2 py-0.5 text-[10px] font-bold text-red-400 ring-1 ring-red-400/20">Voided</span>
    : <span className="inline-flex items-center rounded-md bg-emerald-400/10 px-2 py-0.5 text-[10px] font-bold text-emerald-400 ring-1 ring-emerald-400/20">Active</span>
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
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4"
      style={{ background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)' }}
    >
      <div
        className="w-full max-w-sm rounded-t-2xl sm:rounded-2xl border border-zinc-800 shadow-2xl p-5 pb-8"
        style={{ background: 'linear-gradient(145deg, #141418, #111115)' }}
      >
        {/* Header */}
        <div className="flex items-start justify-between mb-5">
          <div>
            <p className="text-[10px] font-semibold tracking-[0.2em] uppercase text-zinc-600 mb-1">Confirm Action</p>
            <h2
              className="text-lg font-black text-white tracking-tight"
              style={{ fontFamily: '"DM Mono", "IBM Plex Mono", monospace' }}
            >
              Void Expense?
            </h2>
            <p className="text-xs text-zinc-500 mt-1">A reversal entry will be created.</p>
          </div>
          <button
            onClick={onClose}
            className="h-8 w-8 flex items-center justify-center rounded-lg border border-zinc-800 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-300 transition text-xs"
          >✕</button>
        </div>

        {/* Expense preview */}
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 px-4 py-3 mb-5">
          <p className="text-sm font-semibold text-zinc-100 mb-1">{expense.description ?? expense.productName ?? '—'}</p>
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-zinc-600 font-mono">{formatTime(expense.createdAt)}</span>
            <span
              className="text-base font-black text-white tabular-nums"
              style={{ fontFamily: '"DM Mono", "IBM Plex Mono", monospace' }}
            >
              {peso(expense.amount)}
            </span>
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-2">
          <button
            onClick={onClose}
            className="flex-1 min-h-[44px] px-4 py-2 text-sm font-bold rounded-xl border border-zinc-700 bg-zinc-800 text-zinc-300 hover:bg-zinc-700 hover:border-zinc-600 transition active:scale-[0.98]"
          >Cancel</button>
          <button
            onClick={handleConfirm}
            disabled={busy}
            className="flex-1 min-h-[44px] px-4 py-2 text-sm font-bold rounded-xl bg-red-500/90 text-white hover:bg-red-500 border border-red-700/50 disabled:opacity-40 transition active:scale-[0.98]"
          >
            {busy ? (
              <span className="flex items-center justify-center gap-2 font-mono">
                <span className="h-3.5 w-3.5 rounded-full border-2 border-red-300/40 border-t-red-200 animate-spin" />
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
        <label className="block text-[10px] font-semibold tracking-[0.18em] uppercase text-zinc-500 mb-2">
          Description <span className="text-red-400">*</span>
        </label>
        <input
          type="text"
          value={description}
          onChange={e => setDescription(e.target.value)}
          required
          placeholder="e.g. Electricity bill"
          className="w-full px-4 py-3 text-sm border border-zinc-800 rounded-xl bg-zinc-900/80 text-white placeholder:text-zinc-600 focus:outline-none focus:ring-1 focus:ring-zinc-600 focus:border-zinc-600 transition-all duration-150 font-mono"
        />
      </div>

      <div>
        <label className="block text-[10px] font-semibold tracking-[0.18em] uppercase text-zinc-500 mb-2">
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
          className="w-full px-4 py-3 text-sm border border-zinc-800 rounded-xl bg-zinc-900/80 text-white placeholder:text-zinc-600 focus:outline-none focus:ring-1 focus:ring-zinc-600 focus:border-zinc-600 transition-all duration-150 font-mono tabular-nums"
        />
      </div>

      <div className="flex gap-2 pt-1">
        <button
          type="button"
          onClick={() => { setDescription(''); setAmount('') }}
          className="min-h-[44px] px-4 py-2 text-sm font-bold rounded-xl border border-zinc-700 bg-zinc-800 text-zinc-400 hover:bg-zinc-700 hover:text-zinc-200 transition active:scale-[0.98]"
        >Clear</button>
        <button
          type="submit"
          disabled={isSubmitting}
          className="flex-1 min-h-[44px] px-4 py-2 text-sm font-black rounded-xl bg-white text-zinc-900 hover:bg-zinc-100 disabled:opacity-30 active:scale-[0.98] transition shadow-lg shadow-white/5"
        >
          {isSubmitting ? (
            <span className="flex items-center justify-center gap-2 font-mono">
              <span className="h-3.5 w-3.5 rounded-full border-2 border-zinc-400 border-t-zinc-700 animate-spin" />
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
        className="absolute inset-0"
        style={{ background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)' }}
        onClick={onClose}
      />
      <div
        className="relative border-t border-zinc-800 rounded-t-2xl shadow-2xl max-h-[90vh] overflow-y-auto p-5 pb-16"
        style={{ background: 'linear-gradient(180deg, #141418 0%, #0f0f13 100%)' }}
      >
        {/* Handle */}
        <div className="flex justify-center pb-4">
          <div className="w-10 h-1 rounded-full bg-zinc-700" />
        </div>

        <div className="flex items-start justify-between mb-5">
          <div>
            <p className="text-[10px] font-semibold tracking-[0.25em] uppercase text-zinc-600 mb-1">New Entry</p>
            <h2
              className="text-lg font-black text-white tracking-tight"
              style={{ fontFamily: '"DM Mono", "IBM Plex Mono", monospace' }}
            >
              Record Expense
            </h2>
          </div>
          <button
            onClick={onClose}
            className="h-8 w-8 flex items-center justify-center rounded-lg border border-zinc-800 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-300 transition text-xs"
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
    <li
      className={`rounded-2xl border overflow-hidden transition-opacity ${isVoided ? 'opacity-50 border-zinc-800/50' : 'border-zinc-800'
        }`}
      style={{ background: 'linear-gradient(145deg, #141418, #111115)' }}
    >
      {/* Top accent */}
      <div className={`h-[2px] ${isVoided ? 'bg-red-500/40' : 'bg-zinc-700'}`} />

      <div className="p-4 space-y-3">
        {/* Description + status */}
        <div className="flex items-start justify-between gap-2">
          <p className={`font-semibold text-sm flex-1 min-w-0 leading-snug ${isVoided ? 'line-through text-zinc-600' : 'text-zinc-100'
            }`}>
            {exp.description ?? exp.productName ?? '—'}
          </p>
          <StatusBadge voided={isVoided} />
        </div>

        {/* Time + amount */}
        <div className="flex items-end justify-between">
          <div>
            <p className="text-[10px] font-semibold tracking-widest uppercase text-zinc-600 mb-1">Time</p>
            <p className="text-xs text-zinc-400 font-mono">{formatTime(exp.createdAt)}</p>
          </div>
          <p
            className={`text-xl font-black tabular-nums ${isVoided ? 'line-through text-zinc-600' : 'text-white'}`}
            style={{ fontFamily: '"DM Mono", "IBM Plex Mono", monospace' }}
          >
            {peso(exp.amount)}
          </p>
        </div>

        {/* Reversal note */}
        {isVoided && reversal && (
          <div className="rounded-lg border border-red-900/40 bg-red-950/20 px-3 py-2 flex items-center justify-between">
            <span className="text-[11px] text-red-400 font-mono">↳ Voided at {formatTime(reversal.createdAt)}</span>
            <span className="text-[10px] text-red-500 font-bold tracking-wide uppercase">Reversed</span>
          </div>
        )}

        {/* Void action */}
        {!isVoided && (
          <div className="pt-1 border-t border-zinc-800/60">
            <button
              onClick={() => onVoid(exp)}
              className="w-full min-h-[40px] px-4 py-2 text-xs font-black tracking-wide text-red-400 rounded-xl border border-red-900/40 bg-red-950/20 hover:bg-red-950/40 hover:border-red-800/50 active:scale-[0.98] transition uppercase"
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
    <li
      className="rounded-2xl border border-zinc-800 overflow-hidden"
      style={{ background: 'linear-gradient(145deg, #141418, #111115)' }}
    >
      <div className="h-[2px] bg-zinc-700" />
      <div className="p-4 flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <p className="text-[10px] font-semibold tracking-widest uppercase text-zinc-600 mb-1 font-mono">{group.date}</p>
          <p className="font-semibold text-sm text-zinc-100 truncate">{group.description}</p>
          <p className="text-[11px] text-zinc-600 font-mono mt-1">{group.count} {group.count === 1 ? 'entry' : 'entries'}</p>
        </div>
        <p
          className={`text-xl font-black tabular-nums flex-none ${group.totalAmount < 0 ? 'text-red-400' : 'text-white'}`}
          style={{ fontFamily: '"DM Mono", "IBM Plex Mono", monospace' }}
        >
          {peso(group.totalAmount)}
        </p>
      </div>
    </li>
  )
}

// ─── Desktop Table Styles ──────────────────────────────────────────────────────

const th = {
  padding: '10px 16px',
  borderBottom: '1px solid rgba(39,39,42,0.8)',
  background: 'rgba(9,9,11,0.6)',
  color: '#52525b',
  textAlign: 'left',
  fontSize: 10,
  fontWeight: 700,
  letterSpacing: '0.15em',
  textTransform: 'uppercase',
  fontFamily: '"DM Mono", "IBM Plex Mono", monospace',
}
const td = {
  padding: '12px 16px',
  borderBottom: '1px solid rgba(39,39,42,0.5)',
  color: '#a1a1aa',
  fontSize: 13,
  fontFamily: '"DM Mono", "IBM Plex Mono", monospace',
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function ExpensesPage() {
  const [expenses, setExpenses] = useState([])
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [toast, setToast] = useState(null)
  const [view, setView] = useState('detailed')
  const [voidTarget, setVoidTarget] = useState(null)
  const [showSheet, setShowSheet] = useState(false)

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
  const logPagination = usePagination(displayExpenses)
  const summaryPagination = usePagination(summaryGroups)

  return (
    <div className="min-h-screen" style={{ background: '#0c0c0f' }}>

      {/* Grid background */}
      <div
        className="fixed inset-0 pointer-events-none"
        style={{
          backgroundImage: `
            linear-gradient(rgba(255,255,255,0.015) 1px, transparent 1px),
            linear-gradient(90deg, rgba(255,255,255,0.015) 1px, transparent 1px)
          `,
          backgroundSize: '48px 48px',
        }}
      />

      <div className="relative mx-auto max-w-screen-sm px-4 py-6 pb-28 space-y-6 lg:max-w-screen-lg">

        {/* ── Page Header ── */}
        <div className="flex items-start justify-between">
          <div>
            <p className="text-[10px] font-semibold tracking-[0.25em] uppercase text-zinc-600 mb-1">
              Finance
            </p>
            <h1
              className="text-2xl font-black text-white tracking-tight"
              style={{ fontFamily: '"DM Mono", "IBM Plex Mono", monospace' }}
            >
              Expenses
            </h1>
          </div>

          {/* Desktop: Add Expense button */}
          <button
            onClick={() => setShowSheet(true)}
            className="hidden sm:inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-zinc-700 bg-zinc-800 text-white text-xs font-black tracking-wide hover:bg-zinc-700 hover:border-zinc-600 active:scale-[0.97] transition-all duration-150"
          >
            <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
              <path d="M8 3v10M3 8h10" />
            </svg>
            Add Expense
          </button>
        </div>

        {/* ── Stats Cards ── */}
        <div>
          <div className="flex items-center gap-3 mb-3">
            <span className="text-[10px] font-semibold tracking-[0.2em] uppercase text-zinc-500">Overview</span>
            <div className="flex-1 h-px bg-zinc-800" />
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="relative overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900 p-5 flex flex-col gap-3">
              <div className="absolute top-0 left-0 right-0 h-[2px] bg-zinc-600" />
              <p className="text-[10px] font-semibold tracking-[0.18em] uppercase text-zinc-500">Net Total</p>
              <p
                className={`text-2xl font-bold tabular-nums tracking-tight font-mono ${stats.total < 0 ? 'text-red-400' : 'text-white'}`}
                style={{ fontFamily: '"DM Mono", "IBM Plex Mono", monospace' }}
              >
                {peso(stats.total)}
              </p>
            </div>

            <div className="relative overflow-hidden rounded-2xl border border-amber-900/40 bg-zinc-900 p-5 flex flex-col gap-3">
              <div className="absolute top-0 left-0 right-0 h-[2px] bg-amber-400" />
              <p className="text-[10px] font-semibold tracking-[0.18em] uppercase text-zinc-500">Today's Total</p>
              <p
                className={`text-2xl font-bold tabular-nums tracking-tight font-mono ${stats.todayTotal < 0 ? 'text-red-400' : 'text-amber-400'}`}
                style={{ fontFamily: '"DM Mono", "IBM Plex Mono", monospace' }}
              >
                {peso(stats.todayTotal)}
              </p>
            </div>

            <div className="relative overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900 p-5 flex flex-col gap-3">
              <div className="absolute top-0 left-0 right-0 h-[2px] bg-zinc-600" />
              <p className="text-[10px] font-semibold tracking-[0.18em] uppercase text-zinc-500">Units Purchased</p>
              <p
                className="text-2xl font-bold tabular-nums tracking-tight text-white font-mono"
                style={{ fontFamily: '"DM Mono", "IBM Plex Mono", monospace' }}
              >
                {stats.unitsPurchased}
              </p>
            </div>
          </div>
        </div>

        {/* ── Desktop: Record Expense Form ── */}
        <section
          className="hidden sm:block rounded-2xl border border-zinc-800 overflow-hidden"
          style={{ background: 'linear-gradient(145deg, #141418, #111115)' }}
        >
          <div className="px-5 py-4 border-b border-zinc-800/70">
            <p className="text-[10px] font-semibold tracking-[0.25em] uppercase text-zinc-600 mb-1">New Entry</p>
            <h2
              className="text-base font-black text-white tracking-tight"
              style={{ fontFamily: '"DM Mono", "IBM Plex Mono", monospace' }}
            >
              Record Expense
            </h2>
          </div>
          <div className="p-5">
            <ExpenseForm onSubmit={handleSubmit} isSubmitting={isSubmitting} />
          </div>
        </section>

        {/* ── Ledger Header + Toggle ── */}
        <div>
          <div className="flex items-center gap-3 mb-4">
            <span className="text-[10px] font-semibold tracking-[0.2em] uppercase text-zinc-500">Ledger</span>
            <div className="flex-1 h-px bg-zinc-800" />
            {/* View toggle */}
            <div className="flex items-center gap-1 p-1 rounded-xl border border-zinc-800 bg-zinc-900/60">
              {[
                { key: 'detailed', label: 'Log' },
                { key: 'summary', label: 'Summary' },
              ].map(({ key, label }) => (
                <button
                  key={key}
                  onClick={() => setView(key)}
                  className={[
                    'px-3 py-1.5 rounded-lg text-[11px] font-black tracking-wide transition-all duration-150',
                    view === key
                      ? 'bg-white text-zinc-900 shadow'
                      : 'text-zinc-500 hover:text-zinc-300',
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
                  <div className="h-12 w-12 rounded-2xl border border-zinc-800 bg-zinc-900 flex items-center justify-center">
                    <span className="text-xl">📋</span>
                  </div>
                  <p className="text-xs text-zinc-600 font-mono">// No expenses recorded yet.</p>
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

                  <div className="lg:hidden mt-3 rounded-2xl border border-zinc-800 overflow-hidden" style={{ background: 'linear-gradient(145deg, #141418, #111115)' }}>
                    <Pagination {...logPagination} />
                  </div>

                  {/* Desktop table */}
                  <div
                    className="hidden lg:block overflow-x-auto rounded-2xl border border-zinc-800 overflow-hidden"
                    style={{ background: 'linear-gradient(145deg, #141418, #111115)' }}
                  >
                    <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                      <thead>
                        <tr>
                          <th style={th}>Time</th>
                          <th style={th}>Description</th>
                          <th style={{ ...th, textAlign: 'right' }}>Amount</th>
                          <th style={th}>Status</th>
                          <th style={{ ...th, textAlign: 'center' }}>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {logPagination.page.map(exp => {
                          const reversal = reversalMap.get(exp.id)
                          const isVoided = Boolean(reversal)
                          return (
                            <Fragment key={exp.id}>
                              <tr
                                style={{
                                  background: 'transparent',
                                  opacity: isVoided ? 0.45 : 1,
                                  transition: 'background 0.15s',
                                }}
                                onMouseEnter={e => { if (!isVoided) e.currentTarget.style.background = 'rgba(255,255,255,0.02)' }}
                                onMouseLeave={e => { e.currentTarget.style.background = 'transparent' }}
                              >
                                <td style={{ ...td, color: '#52525b', fontSize: 11 }}>{formatTime(exp.createdAt)}</td>
                                <td style={{
                                  ...td,
                                  textDecoration: isVoided ? 'line-through' : 'none',
                                  color: isVoided ? '#3f3f46' : '#e4e4e7',
                                  fontWeight: 600,
                                }}>
                                  {exp.description ?? exp.productName ?? '—'}
                                </td>
                                <td style={{
                                  ...td,
                                  textAlign: 'right',
                                  fontWeight: 800,
                                  fontSize: 14,
                                  textDecoration: isVoided ? 'line-through' : 'none',
                                  color: isVoided ? '#3f3f46' : '#ffffff',
                                }}>
                                  {peso(exp.amount)}
                                </td>
                                <td style={{ ...td }}>
                                  {isVoided
                                    ? <span style={{ background: 'rgba(248,113,113,0.08)', color: '#f87171', fontSize: 10, padding: '3px 8px', borderRadius: 6, fontWeight: 800, letterSpacing: '0.1em', border: '1px solid rgba(248,113,113,0.2)', textTransform: 'uppercase' }}>Voided</span>
                                    : <span style={{ background: 'rgba(52,211,153,0.08)', color: '#34d399', fontSize: 10, padding: '3px 8px', borderRadius: 6, fontWeight: 800, letterSpacing: '0.1em', border: '1px solid rgba(52,211,153,0.2)', textTransform: 'uppercase' }}>Active</span>
                                  }
                                </td>
                                <td style={{ ...td, textAlign: 'center' }}>
                                  {!isVoided && (
                                    <button
                                      onClick={() => setVoidTarget(exp)}
                                      style={{
                                        background: 'rgba(239,68,68,0.08)',
                                        border: '1px solid rgba(239,68,68,0.2)',
                                        cursor: 'pointer',
                                        color: '#f87171',
                                        fontSize: 10,
                                        fontWeight: 800,
                                        letterSpacing: '0.12em',
                                        textTransform: 'uppercase',
                                        padding: '4px 10px',
                                        borderRadius: 6,
                                        fontFamily: '"DM Mono", "IBM Plex Mono", monospace',
                                        transition: 'all 0.15s',
                                      }}
                                    >
                                      Void
                                    </button>
                                  )}
                                </td>
                              </tr>
                              {isVoided && reversal && (
                                <tr key={`${exp.id}-reversal`}>
                                  <td style={{ ...td, paddingLeft: 28, color: '#3f3f46', fontSize: 11, borderBottom: '1px solid rgba(39,39,42,0.8)' }}>
                                    ↳ {formatTime(reversal.createdAt)}
                                  </td>
                                  <td colSpan={4} style={{ ...td, color: '#3f3f46', fontSize: 11, borderBottom: '1px solid rgba(39,39,42,0.8)' }}>
                                    Reversal entry created
                                  </td>
                                </tr>
                              )}
                            </Fragment>
                          )
                        })}
                      </tbody>
                    </table>
                    <div className="border-t border-zinc-800/60">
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
                  <div className="h-12 w-12 rounded-2xl border border-zinc-800 bg-zinc-900 flex items-center justify-center">
                    <span className="text-xl">📊</span>
                  </div>
                  <p className="text-xs text-zinc-600 font-mono">// No expenses recorded yet.</p>
                </div>
              ) : (
                <>
                  {/* Mobile cards */}
                  <ul className="lg:hidden space-y-3">
                    {summaryPagination.page.map(g => (
                      <SummaryCard key={`${g.date}||${g.description}`} group={g} />
                    ))}
                  </ul>

                  <div className="lg:hidden mt-3 rounded-2xl border border-zinc-800 overflow-hidden" style={{ background: 'linear-gradient(145deg, #141418, #111115)' }}>
                    <Pagination {...summaryPagination} />
                  </div>

                  {/* Desktop table */}
                  <div
                    className="hidden lg:block overflow-x-auto rounded-2xl border border-zinc-800 overflow-hidden"
                    style={{ background: 'linear-gradient(145deg, #141418, #111115)' }}
                  >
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
                          <tr
                            key={`${g.date}||${g.description}`}
                            style={{ background: 'transparent', transition: 'background 0.15s' }}
                            onMouseEnter={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.02)' }}
                            onMouseLeave={e => { e.currentTarget.style.background = 'transparent' }}
                          >
                            <td style={{ ...td, color: '#52525b', fontSize: 11 }}>{g.date}</td>
                            <td style={{ ...td, color: '#e4e4e7', fontWeight: 600 }}>{g.description}</td>
                            <td style={{ ...td, textAlign: 'right', color: '#52525b' }}>{g.count}</td>
                            <td style={{ ...td, textAlign: 'right', fontWeight: 800, fontSize: 14, color: g.totalAmount < 0 ? '#f87171' : '#ffffff' }}>
                              {peso(g.totalAmount)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <div className="border-t border-zinc-800/60">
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
          className="lg:hidden fixed bottom-20 right-6 z-40 flex items-center justify-center w-14 h-14 rounded-full border border-zinc-700 bg-zinc-800 text-white shadow-2xl hover:bg-zinc-700 active:scale-95 transition-all duration-150"
          aria-label="Add Expense"
        >
          <span className="text-2xl leading-none font-light">+</span>
        </button>

        {/* ── Toast ── */}
        {toast && (
          <div
            className={[
              'fixed bottom-6 left-1/2 -translate-x-1/2 z-[9999]',
              'flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-2xl text-sm font-bold border',
              'lg:left-auto lg:right-6 lg:translate-x-0 lg:bottom-8',
              toast.type === 'error'
                ? 'bg-red-950/90 border-red-800/60 text-red-300 shadow-red-900/40'
                : 'bg-emerald-950/90 border-emerald-800/60 text-emerald-300 shadow-emerald-900/40',
            ].join(' ')}
            style={{ backdropFilter: 'blur(16px)' }}
          >
            <span>{toast.type === 'error' ? '⚠' : '✓'}</span>
            {toast.message}
          </div>
        )}
      </div>
    </div>
  )
}