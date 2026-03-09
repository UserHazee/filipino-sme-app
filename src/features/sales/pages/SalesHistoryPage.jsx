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

// ─── Status Badge ─────────────────────────────────────────────────────────────

function StatusBadge({ sale }) {
  if (sale.type === 'VOID')
    return <span className="inline-flex items-center rounded-md bg-amber-400/10 px-2 py-0.5 text-[10px] font-bold text-amber-400 ring-1 ring-amber-400/20 tracking-wide">VOID</span>
  if (sale.type === 'reversal')
    return <span className="inline-flex items-center rounded-md bg-red-400/10 px-2 py-0.5 text-[10px] font-bold text-red-400 ring-1 ring-red-400/20 tracking-wide">REVERSAL</span>
  if (sale.status === 'voided')
    return <span className="inline-flex items-center rounded-md bg-red-400/10 px-2 py-0.5 text-[10px] font-bold text-red-400 ring-1 ring-red-400/20 tracking-wide">VOIDED</span>
  return <span className="inline-flex items-center rounded-md bg-emerald-400/10 px-2 py-0.5 text-[10px] font-bold text-emerald-400 ring-1 ring-emerald-400/20 tracking-wide">Active</span>
}

// ─── Void Modal ───────────────────────────────────────────────────────────────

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
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4"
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
              Void Transaction
            </h2>
            <p className="text-xs text-zinc-500 mt-1">This cannot be undone. Stock will be restored.</p>
          </div>
          <button
            onClick={onClose}
            className="h-8 w-8 flex items-center justify-center rounded-lg border border-zinc-800 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-300 transition text-xs"
          >✕</button>
        </div>

        <div className="space-y-4">
          {/* Sale preview */}
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 px-4 py-3">
            <p className="text-sm font-semibold text-zinc-100 mb-1">{sale.productName ?? '—'}</p>
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-zinc-600 font-mono">
                Qty: {safeNumber(sale.quantity)} · {formatTime(sale.createdAt)}
              </span>
              <span
                className="text-base font-black text-white tabular-nums"
                style={{ fontFamily: '"DM Mono", "IBM Plex Mono", monospace' }}
              >
                {peso(sale.total)}
              </span>
            </div>
          </div>

          {/* Quantity */}
          <div>
            <label className="block text-[10px] font-semibold tracking-[0.18em] uppercase text-zinc-500 mb-2">
              Quantity to void
            </label>
            <input
              type="number"
              min={1}
              max={safeNumber(sale.quantity)}
              value={qty}
              onChange={e => setQty(e.target.value)}
              className="w-full px-4 py-3 text-sm border border-zinc-800 bg-zinc-900/80 text-white rounded-xl focus:outline-none focus:ring-1 focus:ring-zinc-600 focus:border-zinc-600 transition font-mono tabular-nums"
            />
          </div>

          {/* Reason */}
          <div>
            <label className="block text-[10px] font-semibold tracking-[0.18em] uppercase text-zinc-500 mb-2">
              Void reason
            </label>
            <select
              value={reason}
              onChange={e => setReason(e.target.value)}
              className="w-full px-4 py-3 text-sm border border-zinc-800 rounded-xl bg-zinc-900/80 text-white focus:outline-none focus:ring-1 focus:ring-zinc-600 focus:border-zinc-600 transition font-mono"
            >
              {VOID_REASONS.map(r => <option key={r}>{r}</option>)}
            </select>
          </div>

          {err && (
            <div className="flex items-center gap-2 rounded-lg border border-red-900/40 bg-red-950/20 px-3 py-2">
              <span className="text-red-400 text-xs">⚠</span>
              <p className="text-xs text-red-400 font-mono">{err}</p>
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-2 pt-1">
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
    </div>
  )
}

// ─── Sale Detail Sheet (mobile) ───────────────────────────────────────────────

function SaleDetailSheet({ sale, onVoid, onClose }) {
  const voided = sale.type === 'VOID' || sale.type === 'reversal' || sale.status === 'voided'
  const canVoid = !voided && safeNumber(sale.quantity) > 0

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end lg:hidden">
      <div
        className="absolute inset-0"
        style={{ background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)' }}
        onClick={onClose}
      />
      <div
        className="relative border-t border-zinc-800 rounded-t-2xl shadow-2xl max-h-[90vh] overflow-y-auto p-5"
        style={{ background: 'linear-gradient(180deg, #141418 0%, #0f0f13 100%)' }}
      >
        {/* Handle */}
        <div className="flex justify-center pb-4">
          <div className="w-10 h-1 rounded-full bg-zinc-700" />
        </div>

        <div className="space-y-5">
          {/* Title row */}
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[10px] font-mono text-zinc-600 mb-1 tracking-widest">{shortId(sale.id)}</p>
              <h2
                className="text-lg font-black text-white tracking-tight"
                style={{ fontFamily: '"DM Mono", "IBM Plex Mono", monospace' }}
              >
                {sale.productName ?? '—'}
              </h2>
            </div>
            <StatusBadge sale={sale} />
          </div>

          {/* Detail grid */}
          <div className="grid grid-cols-2 gap-2.5">
            {[
              { label: 'Quantity', value: Math.abs(safeNumber(sale.quantity)), mono: true },
              { label: 'Unit Price', value: peso(sale.unitPrice), mono: true },
              { label: 'Total', value: peso(Math.abs(safeNumber(sale.total))), mono: true },
              {
                label: 'Profit',
                value: peso(Math.abs(safeNumber(sale.profit))),
                mono: true,
                color: voided ? 'text-zinc-600' : safeNumber(sale.profit) >= 0 ? 'text-emerald-400' : 'text-red-400',
              },
            ].map(row => (
              <div
                key={row.label}
                className="rounded-xl border border-zinc-800 bg-zinc-900/60 px-3 py-3"
              >
                <p className="text-[10px] font-semibold tracking-[0.18em] uppercase text-zinc-600 mb-1.5">{row.label}</p>
                <p className={`text-sm font-black tabular-nums ${row.color ?? 'text-white'}`}
                  style={row.mono ? { fontFamily: '"DM Mono", "IBM Plex Mono", monospace' } : {}}
                >
                  {row.value}
                </p>
              </div>
            ))}
          </div>

          {/* Time */}
          <p className="text-[11px] text-zinc-600 font-mono">Recorded: {formatTime(sale.createdAt)}</p>

          {/* Actions */}
          <div className="flex gap-2 pt-1">
            <button
              onClick={onClose}
              className="flex-1 min-h-[44px] px-4 py-2 text-sm font-bold rounded-xl border border-zinc-700 bg-zinc-800 text-zinc-300 hover:bg-zinc-700 transition active:scale-[0.98]"
            >Close</button>
            {canVoid && (
              <button
                onClick={() => { onVoid(sale); onClose() }}
                className="flex-1 min-h-[44px] px-4 py-2 text-sm font-bold rounded-xl bg-red-500/90 text-white border border-red-700/50 hover:bg-red-500 active:scale-[0.98] transition"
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
    <li
      className={`rounded-2xl border overflow-hidden transition-opacity ${voided ? 'opacity-45 border-zinc-800/50' : 'border-zinc-800'}`}
      style={{ background: 'linear-gradient(145deg, #141418, #111115)' }}
    >
      {/* Top accent */}
      <div className={`h-[2px] ${voided ? 'bg-red-500/30' : 'bg-zinc-700'}`} />

      <div className="p-4">
        <div className="flex justify-between items-start gap-3">
          {/* Left */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <span className="text-[10px] font-mono text-zinc-600 tracking-widest">{shortId(sale.id)}</span>
              <StatusBadge sale={sale} />
            </div>
            <p className={`font-semibold text-sm truncate ${voided ? 'line-through text-zinc-600' : 'text-zinc-100'}`}>
              {sale.productName ?? '—'}
            </p>
            <p className="text-[11px] text-zinc-600 font-mono mt-0.5">{formatTime(sale.createdAt)}</p>
          </div>

          {/* Right: amounts */}
          <div className="flex-none text-right">
            <p
              className={`text-lg font-black tabular-nums ${voided ? 'text-zinc-600' : 'text-white'}`}
              style={{ fontFamily: '"DM Mono", "IBM Plex Mono", monospace' }}
            >
              {peso(Math.abs(safeNumber(sale.total)))}
            </p>
            <p className="text-[11px] text-zinc-600 font-mono mt-0.5">
              ×{Math.abs(safeNumber(sale.quantity))} unit{Math.abs(safeNumber(sale.quantity)) !== 1 ? 's' : ''}
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between mt-3 pt-3 border-t border-zinc-800/60">
          <span className={`text-xs font-black tabular-nums font-mono ${voided ? 'text-zinc-600' : safeNumber(sale.profit) >= 0 ? 'text-emerald-400' : 'text-red-400'
            }`}>
            Profit: {peso(Math.abs(safeNumber(sale.profit)))}
          </span>
          <button
            onClick={() => onViewDetails(sale)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold text-zinc-400 border border-zinc-800 bg-zinc-900/60 rounded-lg hover:border-zinc-700 hover:text-zinc-200 active:scale-[0.97] transition tracking-wide"
          >
            Details
            <svg viewBox="0 0 16 16" className="h-2.5 w-2.5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M6 12l4-4-4-4" />
            </svg>
          </button>
        </div>
      </div>
    </li>
  )
}

// ─── Mobile Summary Card ──────────────────────────────────────────────────────

function SummaryCard({ group }) {
  const [expanded, setExpanded] = useState(false)

  return (
    <li
      className="rounded-2xl border border-zinc-800 overflow-hidden"
      style={{ background: 'linear-gradient(145deg, #141418, #111115)' }}
    >
      <div className={`h-[2px] ${group.totalProfit >= 0 ? 'bg-emerald-500/40' : 'bg-red-500/40'}`} />

      <button
        onClick={() => setExpanded(x => !x)}
        className="w-full px-4 py-4 flex items-center justify-between gap-3 text-left hover:bg-white/[0.02] transition-colors duration-150"
      >
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-zinc-100 truncate text-sm mb-0.5">{group.productName}</p>
          <p className="text-[11px] text-zinc-600 font-mono">
            {group.totalQty} units · {peso(group.totalRevenue)}
          </p>
        </div>
        <div className="flex items-center gap-2.5 flex-none">
          <span
            className={`text-base font-black tabular-nums ${group.totalProfit >= 0 ? 'text-emerald-400' : 'text-red-400'}`}
            style={{ fontFamily: '"DM Mono", "IBM Plex Mono", monospace' }}
          >
            {peso(group.totalProfit)}
          </span>
          <div className={`h-5 w-5 rounded-md border border-zinc-700 bg-zinc-800 flex items-center justify-center transition-transform duration-150 ${expanded ? 'rotate-90' : ''}`}>
            <svg viewBox="0 0 16 16" className="h-2.5 w-2.5 text-zinc-500" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M6 12l4-4-4-4" />
            </svg>
          </div>
        </div>
      </button>

      {expanded && (
        <ul className="border-t border-zinc-800/60 divide-y divide-zinc-800/40">
          {group.transactions.map(s => (
            <li key={s.id} className="flex justify-between px-4 py-2.5 bg-zinc-900/40">
              <span className="text-[11px] text-zinc-600 font-mono">{formatTime(s.createdAt)}</span>
              <span className="text-[11px] text-zinc-500 tabular-nums font-mono">
                ×{safeNumber(s.quantity)} · {peso(s.total)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </li>
  )
}

// ─── Desktop Table Styles ─────────────────────────────────────────────────────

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

export default function SalesHistoryPage() {
  const [allSales, setAllSales] = useState([])
  const [loading, setLoading] = useState(true)
  const [view, setView] = useState('log')
  const [search, setSearch] = useState('')
  const [datePreset, setDatePreset] = useState('all')
  const [voidTarget, setVoidTarget] = useState(null)
  const [detailSale, setDetailSale] = useState(null)
  const [menuOpen, setMenuOpen] = useState(null)

  useEffect(() => {
    getSales().then(data => { setAllSales(data); setLoading(false) })
  }, [])

  useEffect(() => {
    if (!menuOpen) return
    const handler = () => setMenuOpen(null)
    window.addEventListener('click', handler)
    return () => window.removeEventListener('click', handler)
  }, [menuOpen])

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

  const logPagination = usePagination(filtered)
  const summaryPagination = usePagination(productGroups)

  async function handleVoidConfirm(saleId, qty) {
    await voidSaleQuantity(saleId, qty)
    const fresh = await getSales()
    setAllSales(fresh)
    setVoidTarget(null)
    setDetailSale(null)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-[60vh]" style={{ background: '#0c0c0f' }}>
        <div className="flex flex-col items-center gap-4">
          <div className="grid grid-cols-3 gap-1">
            {[...Array(9)].map((_, i) => (
              <div
                key={i}
                className="h-2 w-2 rounded-sm bg-zinc-700"
                style={{ animation: `pulse 1.2s ease-in-out ${i * 0.1}s infinite` }}
              />
            ))}
          </div>
          <p className="text-[10px] font-semibold tracking-[0.3em] uppercase text-zinc-600">Loading</p>
        </div>
      </div>
    )
  }

  const DATE_LABELS = { all: 'All Time', today: 'Today', yesterday: 'Yesterday', '7days': 'Last 7 Days' }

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
        <div>
          <p className="text-[10px] font-semibold tracking-[0.25em] uppercase text-zinc-600 mb-1">
            Finance
          </p>
          <h1
            className="text-2xl font-black text-white tracking-tight"
            style={{ fontFamily: '"DM Mono", "IBM Plex Mono", monospace' }}
          >
            Sales History
          </h1>
        </div>

        {/* ── Sticky Search + Filter Bar ── */}
        <div
          className="sticky top-0 z-10 -mx-4 px-4 py-4 space-y-3 border-b border-zinc-800/80"
          style={{ background: 'rgba(12,12,15,0.94)', backdropFilter: 'blur(16px)' }}
        >
          {/* Search */}
          <div className="relative">
            <svg
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-600 pointer-events-none"
              width="14" height="14" viewBox="0 0 24 24" fill="none"
              stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
            >
              <circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" />
            </svg>
            <input
              type="search"
              placeholder="Search product…"
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2.5 text-sm border border-zinc-800 rounded-xl bg-zinc-900/80 text-white placeholder:text-zinc-600 focus:outline-none focus:ring-1 focus:ring-zinc-600 focus:border-zinc-600 transition font-mono"
            />
          </div>

          {/* Date presets + view toggle */}
          <div className="flex items-center gap-2 overflow-x-auto scrollbar-none">
            {['all', 'today', 'yesterday', '7days'].map(p => (
              <button
                key={p}
                onClick={() => setDatePreset(p)}
                className={[
                  'flex-none px-3 py-1.5 rounded-lg text-[11px] font-bold tracking-wide transition-all duration-150',
                  datePreset === p
                    ? 'bg-white text-zinc-900'
                    : 'bg-zinc-800/60 text-zinc-500 border border-zinc-800 hover:border-zinc-700 hover:text-zinc-300',
                ].join(' ')}
              >
                {DATE_LABELS[p]}
              </button>
            ))}

            {/* View toggle — right side */}
            <div className="ml-auto flex-none flex items-center gap-1 p-1 rounded-xl border border-zinc-800 bg-zinc-900/60">
              {['log', 'summary'].map(v => (
                <button
                  key={v}
                  onClick={() => setView(v)}
                  className={[
                    'px-3 py-1.5 rounded-lg text-[11px] font-black tracking-wide transition-all duration-150',
                    view === v
                      ? 'bg-white text-zinc-900 shadow'
                      : 'text-zinc-500 hover:text-zinc-300',
                  ].join(' ')}
                >
                  {v === 'log' ? 'Log' : 'Summary'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* ── Stats Cards ── */}
        <div>
          <div className="flex items-center gap-3 mb-3">
            <span className="text-[10px] font-semibold tracking-[0.2em] uppercase text-zinc-500">
              {DATE_LABELS[datePreset]}
            </span>
            <div className="flex-1 h-px bg-zinc-800" />
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: 'Products Sold', value: stats.transactions, accent: 'bg-zinc-600', border: 'border-zinc-800', val: 'text-white' },
              { label: 'Units Sold', value: stats.units, accent: 'bg-zinc-600', border: 'border-zinc-800', val: 'text-white' },
              { label: 'Revenue', value: peso(stats.revenue), accent: 'bg-sky-400', border: 'border-sky-900/40', val: 'text-sky-400' },
              {
                label: 'Profit',
                value: peso(stats.profit),
                accent: stats.profit >= 0 ? 'bg-emerald-400' : 'bg-red-400',
                border: stats.profit >= 0 ? 'border-emerald-900/40' : 'border-red-900/40',
                val: stats.profit >= 0 ? 'text-emerald-400' : 'text-red-400',
              },
            ].map(c => (
              <div key={c.label} className={`relative overflow-hidden rounded-2xl border ${c.border} bg-zinc-900 p-5 flex flex-col gap-3`}>
                <div className={`absolute top-0 left-0 right-0 h-[2px] ${c.accent}`} />
                <p className="text-[10px] font-semibold tracking-[0.18em] uppercase text-zinc-500">{c.label}</p>
                <p
                  className={`text-2xl font-bold tabular-nums tracking-tight ${c.val}`}
                  style={{ fontFamily: '"DM Mono", "IBM Plex Mono", monospace' }}
                >
                  {c.value}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* ════ TRANSACTION LOG ════ */}
        {view === 'log' && (
          filtered.length === 0
            ? (
              <div className="py-20 flex flex-col items-center gap-3">
                <div className="h-12 w-12 rounded-2xl border border-zinc-800 bg-zinc-900 flex items-center justify-center">
                  <span className="text-xl">🔍</span>
                </div>
                <p className="text-xs text-zinc-600 font-mono">// No transactions found.</p>
              </div>
            ) : (
              <>
                {/* Mobile cards */}
                <ul className="lg:hidden space-y-3">
                  {logPagination.page.map(s => (
                    <SaleCard key={s.id} sale={s} onViewDetails={setDetailSale} />
                  ))}
                </ul>

                <div className="lg:hidden mt-3 rounded-2xl border border-zinc-800 overflow-hidden" style={{ background: 'linear-gradient(145deg, #141418, #111115)' }}>
                  <Pagination {...logPagination} />
                </div>

                {/* Desktop table */}
                <div
                  className="hidden lg:block overflow-x-auto rounded-2xl border border-zinc-800 overflow-hidden"
                  style={{ background: 'linear-gradient(145deg, #141418, #111115)' }}
                >
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                    <thead>
                      <tr>
                        {[
                          { label: 'Time', align: 'left' },
                          { label: 'Product', align: 'left' },
                          { label: 'Qty', align: 'right' },
                          { label: 'Unit Price', align: 'right' },
                          { label: 'Total', align: 'right' },
                          { label: 'Profit', align: 'right' },
                          { label: 'Status', align: 'left' },
                          { label: '', align: 'center' },
                        ].map(h => (
                          <th key={h.label} style={{ ...th, textAlign: h.align }}>{h.label}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {logPagination.page.map(s => {
                        const voided = s.type === 'VOID' || s.type === 'reversal' || s.status === 'voided'
                        return (
                          <tr
                            key={s.id}
                            style={{ opacity: voided ? 0.4 : 1, background: 'transparent', transition: 'background 0.15s' }}
                            onMouseEnter={e => { if (!voided) e.currentTarget.style.background = 'rgba(255,255,255,0.02)' }}
                            onMouseLeave={e => { e.currentTarget.style.background = 'transparent' }}
                          >
                            <td style={{ ...td, color: '#52525b', fontSize: 11 }}>{formatTime(s.createdAt)}</td>
                            <td style={{ ...td, textDecoration: voided ? 'line-through' : 'none', color: voided ? '#3f3f46' : '#e4e4e7', fontWeight: 600 }}>
                              {s.productName ?? '—'}
                            </td>
                            <td style={{ ...td, textAlign: 'right' }}>{Math.abs(safeNumber(s.quantity))}</td>
                            <td style={{ ...td, textAlign: 'right' }}>{peso(s.unitPrice)}</td>
                            <td style={{ ...td, textAlign: 'right', fontWeight: 800, fontSize: 14, color: voided ? '#3f3f46' : '#ffffff' }}>
                              {peso(Math.abs(safeNumber(s.total)))}
                            </td>
                            <td style={{ ...td, textAlign: 'right', fontWeight: 700, color: voided ? '#3f3f46' : safeNumber(s.profit) >= 0 ? '#34d399' : '#f87171' }}>
                              {peso(Math.abs(safeNumber(s.profit)))}
                            </td>
                            <td style={td}>
                              {s.type === 'VOID' && <span style={{ background: 'rgba(251,191,36,0.08)', color: '#fbbf24', fontSize: 10, padding: '3px 8px', borderRadius: 6, fontWeight: 800, letterSpacing: '0.1em', border: '1px solid rgba(251,191,36,0.2)', textTransform: 'uppercase' }}>VOID</span>}
                              {s.type === 'reversal' && <span style={{ background: 'rgba(248,113,113,0.08)', color: '#f87171', fontSize: 10, padding: '3px 8px', borderRadius: 6, fontWeight: 800, letterSpacing: '0.1em', border: '1px solid rgba(248,113,113,0.2)', textTransform: 'uppercase' }}>REVERSAL</span>}
                              {s.status === 'voided' && s.type !== 'VOID' && s.type !== 'reversal' && <span style={{ background: 'rgba(248,113,113,0.08)', color: '#f87171', fontSize: 10, padding: '3px 8px', borderRadius: 6, fontWeight: 800, letterSpacing: '0.1em', border: '1px solid rgba(248,113,113,0.2)', textTransform: 'uppercase' }}>VOIDED</span>}
                              {!voided && <span style={{ background: 'rgba(52,211,153,0.08)', color: '#34d399', fontSize: 10, padding: '3px 8px', borderRadius: 6, fontWeight: 800, letterSpacing: '0.1em', border: '1px solid rgba(52,211,153,0.2)', textTransform: 'uppercase' }}>Active</span>}
                            </td>
                            <td style={{ ...td, textAlign: 'center', position: 'relative' }}>
                              {!voided && safeNumber(s.quantity) > 0 && (
                                <>
                                  <button
                                    onClick={e => { e.stopPropagation(); setMenuOpen(menuOpen === s.id ? null : s.id) }}
                                    style={{
                                      background: 'rgba(255,255,255,0.04)',
                                      border: '1px solid rgba(63,63,70,0.8)',
                                      cursor: 'pointer',
                                      fontSize: 14,
                                      color: '#71717a',
                                      padding: '3px 8px',
                                      borderRadius: 6,
                                      lineHeight: 1.4,
                                      fontFamily: 'monospace',
                                      letterSpacing: '0.05em',
                                    }}
                                    title="Actions"
                                  >⋯</button>
                                  {menuOpen === s.id && (
                                    <div
                                      onClick={e => e.stopPropagation()}
                                      style={{
                                        position: 'absolute', right: 8, top: 40,
                                        background: 'linear-gradient(145deg, #141418, #111115)',
                                        border: '1px solid rgba(39,39,42,0.9)',
                                        borderRadius: 10,
                                        boxShadow: '0 8px 32px rgba(0,0,0,0.5)',
                                        zIndex: 100, minWidth: 160,
                                      }}
                                    >
                                      <button
                                        onClick={() => { setMenuOpen(null); setVoidTarget(s) }}
                                        style={{
                                          display: 'block', width: '100%',
                                          padding: '12px 16px', textAlign: 'left',
                                          background: 'none', border: 'none', cursor: 'pointer',
                                          color: '#f87171', fontWeight: 700, fontSize: 12,
                                          fontFamily: '"DM Mono", "IBM Plex Mono", monospace',
                                          letterSpacing: '0.05em',
                                        }}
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
                  <div className="border-t border-zinc-800/60">
                    <Pagination {...logPagination} />
                  </div>
                </div>
              </>
            )
        )}

        {/* ════ PRODUCT SUMMARY ════ */}
        {view === 'summary' && (
          productGroups.length === 0
            ? (
              <div className="py-20 flex flex-col items-center gap-3">
                <div className="h-12 w-12 rounded-2xl border border-zinc-800 bg-zinc-900 flex items-center justify-center">
                  <span className="text-xl">📊</span>
                </div>
                <p className="text-xs text-zinc-600 font-mono">// No transactions found.</p>
              </div>
            ) : (
              <>
                {/* Mobile accordion */}
                <ul className="lg:hidden space-y-3">
                  {summaryPagination.page.map(g => (
                    <SummaryCard key={g.productName} group={g} />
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
                  <div className="border-t border-zinc-800/60">
                    <Pagination {...summaryPagination} />
                  </div>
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

// ─── Desktop Summary Row ──────────────────────────────────────────────────────

function SummaryRow({ group }) {
  const [expanded, setExpanded] = useState(false)

  return (
    <>
      <tr
        onClick={() => setExpanded(x => !x)}
        style={{ cursor: 'pointer', background: 'transparent', transition: 'background 0.15s' }}
        onMouseEnter={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.02)' }}
        onMouseLeave={e => { e.currentTarget.style.background = 'transparent' }}
      >
        <td style={{ ...td, color: '#e4e4e7', fontWeight: 600 }}>
          <span style={{ marginRight: 8, color: '#52525b', fontSize: 10 }}>{expanded ? '▾' : '▸'}</span>
          {group.productName}
        </td>
        <td style={{ ...td, textAlign: 'right' }}>{group.totalQty}</td>
        <td style={{ ...td, textAlign: 'right', fontWeight: 700, color: '#e4e4e7' }}>{peso(group.totalRevenue)}</td>
        <td style={{ ...td, textAlign: 'right', fontWeight: 800, color: group.totalProfit >= 0 ? '#34d399' : '#f87171' }}>
          {peso(group.totalProfit)}
        </td>
      </tr>
      {expanded && group.transactions.map(s => (
        <tr key={s.id} style={{ background: 'rgba(0,0,0,0.2)' }}>
          <td style={{ ...td, paddingLeft: 32, color: '#3f3f46', fontSize: 11 }}>↳ {formatTime(s.createdAt)}</td>
          <td style={{ ...td, textAlign: 'right', fontSize: 11, color: '#3f3f46' }}>{safeNumber(s.quantity)}</td>
          <td style={{ ...td, textAlign: 'right', fontSize: 11, color: '#3f3f46' }}>{peso(s.total)}</td>
          <td style={{ ...td, textAlign: 'right', fontSize: 11, color: '#3f3f46' }}>{peso(s.profit)}</td>
        </tr>
      ))}
    </>
  )
}