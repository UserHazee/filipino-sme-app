import { useState, useEffect, useMemo } from 'react'
import { getSales, voidSaleQuantity } from '../services/salesService'
import usePagination from '../../../hooks/usePagination'
import Pagination from '../../../components/Pagination'

// ─── Helpers ────────────────────────────────────────────────────────────────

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

function shortId(id) {
  if (!id) return '—'
  return '#' + id.slice(-6).toUpperCase()
}

function isActive(s) {
  return (s.status ?? 'active') !== 'voided' && s.type !== 'VOID' && s.type !== 'reversal'
}

function getDateBound(preset) {
  const now = new Date()
  if (preset === 'today') {
    const s = new Date(now); s.setHours(0, 0, 0, 0)
    const e = new Date(now); e.setHours(23, 59, 59, 999)
    return { start: s, end: e }
  }
  if (preset === 'yesterday') {
    const s = new Date(now); s.setDate(s.getDate() - 1); s.setHours(0, 0, 0, 0)
    const e = new Date(now); e.setDate(e.getDate() - 1); e.setHours(23, 59, 59, 999)
    return { start: s, end: e }
  }
  if (preset === '7days') {
    const s = new Date(now); s.setDate(s.getDate() - 6); s.setHours(0, 0, 0, 0)
    const e = new Date(now); e.setHours(23, 59, 59, 999)
    return { start: s, end: e }
  }
  return null
}

// ─── Status badge ────────────────────────────────────────────────────────────

function StatusBadge({ sale }) {
  if (sale.type === 'VOID')
    return <span className="inline-flex items-center rounded-full bg-amber-500/10 px-2 py-0.5 text-[10px] font-bold text-amber-400">VOID</span>
  if (sale.type === 'reversal')
    return <span className="inline-flex items-center rounded-full bg-red-500/10 px-2 py-0.5 text-[10px] font-bold text-red-400">REVERSAL</span>
  if (sale.status === 'voided')
    return <span className="inline-flex items-center rounded-full bg-red-500/10 px-2 py-0.5 text-[10px] font-bold text-red-400">VOIDED</span>
  return <span className="inline-flex items-center rounded-full bg-green-500/10 px-2 py-0.5 text-[10px] font-bold text-green-400">Active</span>
}

// ─── Void Modal ──────────────────────────────────────────────────────────────

const VOID_REASONS = ['Input Error', 'Refund', 'Duplicate', 'Other']

function VoidModal({ sale, onConfirm, onClose }) {
  const [reason, setReason] = useState('Input Error')
  const [qty, setQty] = useState(safeNumber(sale.quantity))
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  async function handleConfirm() {
    const q = Number(qty)
    if (!q || q <= 0) { setErr('Quantity must be greater than 0'); return }
    if (q > safeNumber(sale.quantity)) { setErr(`Max ${sale.quantity}`); return }
    setBusy(true)
    try {
      await onConfirm(sale.id, q, reason)
    } catch (e) {
      setErr(e.message)
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-sm bg-slate-900 rounded-t-2xl sm:rounded-2xl shadow-lg border border-slate-800 p-5 modal-enter">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-lg font-semibold text-white">Void Transaction</h2>
            <p className="text-sm text-slate-400 mt-0.5">This cannot be undone. Stock will be restored.</p>
          </div>
          <button
            onClick={onClose}
            className="h-10 w-10 flex items-center justify-center rounded-full text-slate-400 hover:bg-slate-800 text-base"
          >✕</button>
        </div>

        <div className="space-y-3">
          {/* Sale info */}
          <div className="rounded-2xl bg-slate-800 px-4 py-3 text-sm">
            <p className="font-semibold text-slate-100">{sale.productName ?? '—'}</p>
            <p className="text-slate-400 mt-0.5 text-sm">
              Qty: {safeNumber(sale.quantity)} · {peso(sale.total)} · {formatTime(sale.createdAt)}
            </p>
          </div>

          {/* Quantity */}
          <div>
            <label className="block text-xs text-slate-400 mb-1">Quantity to void</label>
            <input
              type="number"
              min={1}
              max={safeNumber(sale.quantity)}
              value={qty}
              onChange={e => setQty(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-700 bg-slate-800 text-white rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500"
            />
          </div>

          {/* Reason */}
          <div>
            <label className="block text-xs text-slate-400 mb-1">Void reason</label>
            <select
              value={reason}
              onChange={e => setReason(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-700 rounded-xl bg-slate-800 text-white focus:outline-none focus:ring-2 focus:ring-red-500"
            >
              {VOID_REASONS.map(r => <option key={r}>{r}</option>)}
            </select>
          </div>

          {err && <p className="text-sm text-red-400">{err}</p>}

          {/* Actions */}
          <div className="flex gap-2 pt-1">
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

// ─── Sale Detail Sheet (mobile) ───────────────────────────────────────────────

function SaleDetailSheet({ sale, onVoid, onClose }) {
  const voided = sale.type === 'VOID' || sale.type === 'reversal' || sale.status === 'voided'
  const canVoid = !voided && safeNumber(sale.quantity) > 0

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end lg:hidden">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />

      {/* Sheet */}
      <div className="relative bg-slate-900 border-t border-slate-800 rounded-t-2xl shadow-lg max-h-[90vh] overflow-y-auto p-5 modal-enter">
        {/* Handle */}
        <div className="flex justify-center pb-4">
          <div className="w-10 h-1 rounded-full bg-slate-700" />
        </div>

        <div className="space-y-4">
          {/* Title row */}
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs text-slate-500 font-mono">{shortId(sale.id)}</p>
              <h2 className="text-lg font-semibold text-white mt-0.5">{sale.productName ?? '—'}</h2>
            </div>
            <StatusBadge sale={sale} />
          </div>

          {/* Detail grid */}
          <div className="grid grid-cols-2 gap-3">
            {[
              { label: 'Quantity', value: Math.abs(safeNumber(sale.quantity)) },
              { label: 'Unit Price', value: peso(sale.unitPrice) },
              { label: 'Total', value: peso(Math.abs(safeNumber(sale.total))) },
              {
                label: 'Profit',
                value: peso(Math.abs(safeNumber(sale.profit))),
                color: voided ? 'text-slate-500' : safeNumber(sale.profit) >= 0 ? 'text-green-400' : 'text-red-400',
              },
            ].map(row => (
              <div key={row.label} className="rounded-2xl bg-slate-800 px-3 py-2.5">
                <p className="text-xs text-slate-400">{row.label}</p>
                <p className={`mt-0.5 text-sm font-semibold ${row.color ?? 'text-white'}`}>{row.value}</p>
              </div>
            ))}
          </div>

          {/* Time */}
          <p className="text-sm text-slate-400">Recorded: {formatTime(sale.createdAt)}</p>

          {/* Actions */}
          <div className="flex gap-2">
            <button
              onClick={onClose}
              className="flex-1 min-h-[44px] px-4 py-2 text-sm font-semibold rounded-xl bg-slate-800 text-slate-300 hover:bg-slate-700 transition"
            >Close</button>
            {canVoid && (
              <button
                onClick={() => { onVoid(sale); onClose() }}
                className="flex-1 min-h-[44px] px-4 py-2 text-sm font-semibold rounded-xl bg-red-500 text-white hover:bg-red-600 active:scale-95 transition"
              >Void Transaction</button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

// ─── Mobile Sale Card ─────────────────────────────────────────────────────────

function SaleCard({ sale, onViewDetails }) {
  const voided = sale.type === 'VOID' || sale.type === 'reversal' || sale.status === 'voided'

  return (
    <li className={`bg-slate-900 rounded-2xl shadow-lg p-4 border border-slate-800 ${voided ? 'opacity-60' : ''}`}>
      <div className="flex justify-between items-start gap-3">
        {/* Left */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[10px] font-mono text-slate-500">{shortId(sale.id)}</span>
            <StatusBadge sale={sale} />
          </div>
          <p className={`mt-1 font-semibold text-slate-100 truncate text-sm ${voided ? 'line-through text-slate-500' : ''}`}>
            {sale.productName ?? '—'}
          </p>
          <p className="text-sm text-slate-400 mt-0.5">{formatTime(sale.createdAt)}</p>
        </div>

        {/* Right: amounts */}
        <div className="flex-none text-right">
          <p className={`text-lg font-semibold tabular-nums ${voided ? 'text-slate-500' : 'text-white'}`}>
            {peso(Math.abs(safeNumber(sale.total)))}
          </p>
          <p className="text-sm text-slate-400 mt-0.5">
            {Math.abs(safeNumber(sale.quantity))} item{Math.abs(safeNumber(sale.quantity)) !== 1 ? 's' : ''}
          </p>
        </div>
      </div>

      {/* Footer row */}
      <div className="flex items-center justify-between mt-3 pt-3 border-t border-slate-800">
        <span className={`text-sm font-semibold tabular-nums ${voided ? 'text-slate-500' : safeNumber(sale.profit) >= 0 ? 'text-green-400' : 'text-red-400'}`}>
          Profit: {peso(Math.abs(safeNumber(sale.profit)))}
        </span>
        <button
          onClick={() => onViewDetails(sale)}
          className="inline-flex items-center gap-1 min-h-[36px] px-3 py-1.5 text-xs font-semibold text-white bg-slate-800 border border-slate-700 rounded-xl hover:bg-slate-700 active:scale-95 transition"
        >
          View Details
          <svg viewBox="0 0 16 16" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M6 12l4-4-4-4" />
          </svg>
        </button>
      </div>
    </li>
  )
}

// ─── Mobile Summary Card ──────────────────────────────────────────────────────

function SummaryCard({ group }) {
  const [expanded, setExpanded] = useState(false)

  return (
    <li className="bg-slate-900 rounded-2xl shadow-lg border border-slate-800 overflow-hidden">
      <button
        onClick={() => setExpanded(x => !x)}
        className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left"
      >
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-slate-100 truncate text-sm">{group.productName}</p>
          <p className="text-sm text-slate-400 mt-0.5">{group.totalQty} units · {peso(group.totalRevenue)}</p>
        </div>
        <div className="flex items-center gap-2 flex-none">
          <span className={`text-lg font-semibold tabular-nums ${group.totalProfit >= 0 ? 'text-green-400' : 'text-red-400'}`}>
            {peso(group.totalProfit)}
          </span>
          <svg viewBox="0 0 16 16" className={`h-4 w-4 text-slate-500 transition-transform ${expanded ? 'rotate-90' : ''}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M6 12l4-4-4-4" />
          </svg>
        </div>
      </button>

      {expanded && (
        <ul className="border-t border-slate-800 divide-y divide-slate-800">
          {group.transactions.map(s => (
            <li key={s.id} className="flex justify-between px-4 py-2.5 bg-slate-800/60">
              <span className="text-sm text-slate-400">{formatTime(s.createdAt)}</span>
              <span className="text-sm text-slate-400 tabular-nums">×{safeNumber(s.quantity)} · {peso(s.total)}</span>
            </li>
          ))}
        </ul>
      )}
    </li>
  )
}

// ─── Desktop Table Styles ─────────────────────────────────────────────────────

const th = { padding: '9px 12px', border: '1px solid #1f2937', background: '#0b1220', color: '#94a3b8', textAlign: 'left', fontSize: 13, fontWeight: 600 }
const td = { padding: '9px 12px', border: '1px solid #1f2937', color: '#cbd5e1', fontSize: 13 }

// ─── Main Page ───────────────────────────────────────────────────────────────

export default function SalesHistoryPage() {
  // 1. State
  const [allSales, setAllSales] = useState([])
  const [loading, setLoading] = useState(true)
  const [view, setView] = useState('log')           // 'log' | 'summary'
  const [search, setSearch] = useState('')
  const [datePreset, setDatePreset] = useState('all')
  const [voidTarget, setVoidTarget] = useState(null)   // sale being voided
  const [detailSale, setDetailSale] = useState(null)   // sale shown in mobile sheet
  const [menuOpen, setMenuOpen] = useState(null)        // desktop ⋯ menu

  // 2. Data loading
  useEffect(() => {
    getSales().then(data => { setAllSales(data); setLoading(false) })
  }, [])

  // Close desktop menu on outside click
  useEffect(() => {
    if (!menuOpen) return
    const handler = () => setMenuOpen(null)
    window.addEventListener('click', handler)
    return () => window.removeEventListener('click', handler)
  }, [menuOpen])

  // 3. Derived data — all useMemo before usePagination
  const filtered = useMemo(() => {
    const bounds = getDateBound(datePreset)
    const q = search.toLowerCase()
    return allSales.filter(s => {
      if (q && !(s.productName ?? '').toLowerCase().includes(q)) return false
      if (bounds && s.createdAt) {
        const d = new Date(s.createdAt)
        if (d < bounds.start || d > bounds.end) return false
      }
      return true
    })
  }, [allSales, search, datePreset])

  const stats = useMemo(() => {
    const active = filtered.filter(isActive)
    return {
      transactions: active.length,
      units: active.reduce((a, s) => a + safeNumber(s.quantity), 0),
      revenue: active.reduce((a, s) => a + safeNumber(s.total), 0),
      profit: active.reduce((a, s) => a + safeNumber(s.profit), 0),
    }
  }, [filtered])

  const productGroups = useMemo(() => {
    const active = filtered.filter(isActive)
    const map = active.reduce((acc, s) => {
      const key = s.productId ?? s.productName
      if (!acc[key]) acc[key] = { productName: s.productName ?? '—', totalQty: 0, totalRevenue: 0, totalProfit: 0, transactions: [] }
      acc[key].totalQty += safeNumber(s.quantity)
      acc[key].totalRevenue += safeNumber(s.total)
      acc[key].totalProfit += safeNumber(s.profit)
      acc[key].transactions.push(s)
      return acc
    }, {})
    return Object.values(map).sort((a, b) => b.totalRevenue - a.totalRevenue)
  }, [filtered])

  // 4. Pagination — after all useMemo
  const logPagination     = usePagination(filtered)
  const summaryPagination = usePagination(productGroups)

  async function handleVoidConfirm(saleId, qty) {
    await voidSaleQuantity(saleId, qty)
    const fresh = await getSales()
    setAllSales(fresh)
    setVoidTarget(null)
    setDetailSale(null)
  }

  if (loading) return <div className="p-8 text-sm text-slate-400">Loading…</div>

  const DATE_LABELS = { all: 'All Time', today: 'Today', yesterday: 'Yesterday', '7days': 'Last 7 Days' }

  return (
    <div className="min-h-screen bg-slate-950">
      <div className="mx-auto max-w-screen-sm px-4 py-4 pb-28 space-y-4">

      {/* ── Sticky search + filter bar ── */}
      <div className="sticky top-0 z-10 bg-slate-950/95 backdrop-blur border-b border-slate-800 -mx-4 px-4 py-4 space-y-3">
        {/* Search */}
        <div className="relative">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z" clipRule="evenodd" />
          </svg>
          <input
            type="search"
            placeholder="Search product…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-sm border border-slate-700 rounded-xl bg-slate-800 text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        {/* Date presets + view toggle */}
        <div className="flex items-center gap-2 overflow-x-auto scrollbar-none">
          {['all', 'today', 'yesterday', '7days'].map(p => (
            <button
              key={p}
              onClick={() => setDatePreset(p)}
              className={[
                'flex-none rounded-full px-3 py-1 text-xs font-semibold transition-all',
                datePreset === p
                  ? 'bg-indigo-500 text-white shadow-sm'
                  : 'bg-slate-800 text-slate-400 hover:bg-slate-700',
              ].join(' ')}
            >
              {DATE_LABELS[p]}
            </button>
          ))}

          <div className="ml-auto flex-none flex gap-1">
            {['log', 'summary'].map(v => (
              <button
                key={v}
                onClick={() => setView(v)}
                className={[
                  'rounded-full px-3 py-1 text-xs font-semibold transition-all',
                  view === v
                    ? 'bg-indigo-500 text-white'
                    : 'bg-slate-800 text-slate-400 hover:bg-slate-700',
                ].join(' ')}
              >
                {v === 'log' ? 'Log' : 'Summary'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ── Stats Cards ── */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: 'Products Sold', value: stats.transactions },
          { label: 'Units Sold',   value: stats.units },
          { label: 'Revenue',      value: peso(stats.revenue) },
          { label: 'Profit',       value: peso(stats.profit), color: stats.profit >= 0 ? 'text-green-400' : 'text-red-400' },
        ].map(c => (
          <div key={c.label} className="bg-slate-900 border border-slate-800 rounded-2xl shadow-lg p-4">
            <p className="text-xs text-slate-400 mb-1">{c.label}</p>
            <p className={`text-lg font-semibold text-white tabular-nums ${c.color ?? 'text-white'}`}>{c.value}</p>
          </div>
        ))}
      </div>

      {/* ════════════════ TRANSACTION LOG ════════════════ */}
      {view === 'log' && (
        filtered.length === 0
          ? <p className="py-16 text-center text-sm text-slate-400">No transactions found.</p>
          : (
            <>
              {/* Mobile cards */}
              <ul className="lg:hidden space-y-3">
                {logPagination.page.map(s => (
                  <SaleCard key={s.id} sale={s} onViewDetails={setDetailSale} />
                ))}
              </ul>

              {/* Mobile pagination */}
              <div className="lg:hidden mt-2 rounded-2xl border border-slate-800 bg-slate-900 shadow-lg">
                <Pagination {...logPagination} />
              </div>

              {/* Desktop table */}
              <div className="hidden lg:block overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900 shadow-lg">
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                  <thead>
                    <tr>
                      {['Time', 'Product', 'Qty', 'Unit Price', 'Total', 'Profit', 'Status', ''].map(h => (
                        <th key={h} style={{ ...th, textAlign: ['Qty', 'Unit Price', 'Total', 'Profit'].includes(h) ? 'right' : 'left' }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {logPagination.page.map(s => {
                      const voided = s.type === 'VOID' || s.type === 'reversal' || s.status === 'voided'
                      const rowStyle = voided
                        ? { background: '#0f172a', color: '#64748b', textDecoration: 'line-through' }
                        : { background: '#0f172a' }
                      return (
                        <tr key={s.id} style={rowStyle}>
                          <td style={td}>{formatTime(s.createdAt)}</td>
                          <td style={td}>{s.productName ?? '—'}</td>
                          <td style={{ ...td, textAlign: 'right' }}>{Math.abs(safeNumber(s.quantity))}</td>
                          <td style={{ ...td, textAlign: 'right' }}>{peso(s.unitPrice)}</td>
                          <td style={{ ...td, textAlign: 'right' }}>{peso(Math.abs(safeNumber(s.total)))}</td>
                          <td style={{ ...td, textAlign: 'right', color: voided ? '#64748b' : safeNumber(s.profit) >= 0 ? '#4ade80' : '#f87171', fontWeight: 600 }}>
                            {peso(Math.abs(safeNumber(s.profit)))}
                          </td>
                          <td style={td}>
                            {s.type === 'VOID' && <span style={{ background: 'rgba(245,158,11,0.12)', color: '#f59e0b', fontSize: 11, padding: '2px 8px', borderRadius: 12, fontWeight: 700 }}>VOID</span>}
                            {s.type === 'reversal' && <span style={{ background: 'rgba(248,113,113,0.12)', color: '#f87171', fontSize: 11, padding: '2px 8px', borderRadius: 12, fontWeight: 700 }}>REVERSAL</span>}
                            {s.status === 'voided' && s.type !== 'VOID' && s.type !== 'reversal' && <span style={{ background: 'rgba(248,113,113,0.12)', color: '#f87171', fontSize: 11, padding: '2px 8px', borderRadius: 12, fontWeight: 700 }}>VOIDED</span>}
                            {!voided && <span style={{ background: 'rgba(34,197,94,0.12)', color: '#4ade80', fontSize: 11, padding: '2px 8px', borderRadius: 12, fontWeight: 700 }}>Active</span>}
                          </td>
                          <td style={{ ...td, textAlign: 'center', position: 'relative' }}>
                            {!voided && safeNumber(s.quantity) > 0 && (
                              <>
                                <button
                                  onClick={e => { e.stopPropagation(); setMenuOpen(menuOpen === s.id ? null : s.id) }}
                                  style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 18, color: '#94a3b8', padding: '0 4px', lineHeight: 1 }}
                                  title="Actions"
                                >⋯</button>
                                {menuOpen === s.id && (
                                  <div
                                    onClick={e => e.stopPropagation()}
                                    style={{ position: 'absolute', right: 8, top: 36, background: '#0b1220', border: '1px solid #1f2937', borderRadius: 12, boxShadow: '0 4px 16px rgba(0,0,0,0.3)', zIndex: 100, minWidth: 150 }}
                                  >
                                    <button
                                      onClick={() => { setMenuOpen(null); setVoidTarget(s) }}
                                      style={{ display: 'block', width: '100%', padding: '12px 16px', textAlign: 'left', background: 'none', border: 'none', cursor: 'pointer', color: '#f87171', fontWeight: 600, fontSize: 13 }}
                                    >
                                      Void Transaction
                                    </button>
                                  </div>
                                )}
                              </>
                            )}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
                <Pagination {...logPagination} />
              </div>
            </>
          )
      )}

      {/* ════════════════ PRODUCT SUMMARY ════════════════ */}
      {view === 'summary' && (
        productGroups.length === 0
          ? <p className="py-16 text-center text-sm text-slate-400">No transactions found.</p>
          : (
            <>
              {/* Mobile accordion cards */}
              <ul className="lg:hidden space-y-3">
                {summaryPagination.page.map(g => (
                  <SummaryCard key={g.productName} group={g} />
                ))}
              </ul>

              {/* Mobile pagination */}
              <div className="lg:hidden mt-2 rounded-2xl border border-slate-800 bg-slate-900 shadow-lg">
                <Pagination {...summaryPagination} />
              </div>

              {/* Desktop table */}
              <div className="hidden lg:block overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900 shadow-lg">
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                  <thead>
                    <tr>
                      <th style={th}>Product</th>
                      <th style={{ ...th, textAlign: 'right' }}>Total Qty Sold</th>
                      <th style={{ ...th, textAlign: 'right' }}>Revenue</th>
                      <th style={{ ...th, textAlign: 'right' }}>Profit</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summaryPagination.page.map(g => (
                      <SummaryRow key={g.productName} group={g} />
                    ))}
                  </tbody>
                </table>
                <Pagination {...summaryPagination} />
              </div>
            </>
          )
      )}

      {/* ── Mobile Sale Detail Sheet ── */}
      {detailSale && (
        <SaleDetailSheet
          sale={detailSale}
          onVoid={setVoidTarget}
          onClose={() => setDetailSale(null)}
        />
      )}

      {/* ── Void Modal ── */}
      {voidTarget && (
        <VoidModal
          sale={voidTarget}
          onConfirm={handleVoidConfirm}
          onClose={() => setVoidTarget(null)}
        />
      )}
      </div>
    </div>
  )
}

// ─── Desktop Summary Row (table expand) ──────────────────────────────────────

function SummaryRow({ group }) {
  const [expanded, setExpanded] = useState(false)

  return (
    <>
      <tr
        onClick={() => setExpanded(x => !x)}
        style={{ cursor: 'pointer', background: expanded ? '#0b1220' : '#0f172a' }}
      >
        <td style={td}>{expanded ? '▾' : '▸'} {group.productName}</td>
        <td style={{ ...td, textAlign: 'right' }}>{group.totalQty}</td>
        <td style={{ ...td, textAlign: 'right' }}>{peso(group.totalRevenue)}</td>
        <td style={{ ...td, textAlign: 'right', color: group.totalProfit >= 0 ? '#4ade80' : '#f87171', fontWeight: 600 }}>{peso(group.totalProfit)}</td>
      </tr>
      {expanded && group.transactions.map(s => (
        <tr key={s.id} style={{ background: '#0b1220' }}>
          <td style={{ ...td, paddingLeft: 28, color: '#64748b', fontSize: 12 }}>↳ {formatTime(s.createdAt)}</td>
          <td style={{ ...td, textAlign: 'right', fontSize: 12, color: '#64748b' }}>{safeNumber(s.quantity)}</td>
          <td style={{ ...td, textAlign: 'right', fontSize: 12, color: '#64748b' }}>{peso(s.total)}</td>
          <td style={{ ...td, textAlign: 'right', fontSize: 12, color: '#64748b' }}>{peso(s.profit)}</td>
        </tr>
      ))}
    </>
  )
}
