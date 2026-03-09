import { useState, useEffect, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { getStockMovements, MOVEMENT_TYPES, MOVEMENT_LABELS, MOVEMENT_BADGE } from '../services/inventoryEventService'
import usePagination from '../../../hooks/usePagination'
import Pagination from '../../../components/Pagination'

// ── Helpers ───────────────────────────────────────────────────────────────────

function formatDate(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })
}

function formatTime(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleTimeString('en-PH', { hour: '2-digit', minute: '2-digit' })
}

// ── Card accent: top-border color keyed by movement type ─────────────────────

const CARD_ACCENT = {
  SALE: 'bg-sky-400',
  RESTOCK: 'bg-emerald-400',
  DAMAGE: 'bg-red-400',
  SPOILED: 'bg-orange-400',
  CORRECTION: 'bg-violet-400',
  TRANSFER_OUT: 'bg-amber-400',
  TRANSFER_IN: 'bg-teal-400',
  VOID_SALE: 'bg-red-300',
  MANUAL_ADJUSTMENT: 'bg-zinc-400',
}

// ── Filter config ─────────────────────────────────────────────────────────────

const FILTER_OPTIONS = [
  { label: 'All', value: null },
  { label: 'Sales', value: MOVEMENT_TYPES.SALE },
  { label: 'Restocks', value: MOVEMENT_TYPES.RESTOCK },
  { label: 'Damage', value: MOVEMENT_TYPES.DAMAGE },
  { label: 'Spoiled', value: MOVEMENT_TYPES.SPOILED },
  { label: 'Corrections', value: MOVEMENT_TYPES.CORRECTION },
  { label: 'Transfers', value: MOVEMENT_TYPES.TRANSFER_OUT },
  { label: 'Voids', value: MOVEMENT_TYPES.VOID_SALE },
]

// ── Sub-components ────────────────────────────────────────────────────────────

function MovementBadge({ type }) {
  const label = MOVEMENT_LABELS[type] ?? type
  const cls = MOVEMENT_BADGE[type] ?? 'bg-zinc-800 text-zinc-400'
  return (
    <span className={`inline-flex items-center rounded-md px-2 py-0.5 text-[10px] font-bold tracking-wide ring-1 ring-inset ${cls}`}>
      {label}
    </span>
  )
}

function QtyCell({ quantity }) {
  const isNeg = quantity < 0
  return (
    <span
      className={`tabular-nums font-black text-sm ${isNeg ? 'text-red-400' : 'text-emerald-400'}`}
      style={{ fontFamily: '"DM Mono", "IBM Plex Mono", monospace' }}
    >
      {isNeg ? '' : '+'}{quantity}
    </span>
  )
}

// ── Mobile movement card ──────────────────────────────────────────────────────

function MovementCard({ m }) {
  const accent = CARD_ACCENT[m.eventType] ?? 'bg-zinc-600'

  return (
    <li
      className="rounded-2xl border border-zinc-800 overflow-hidden hover:bg-white/[0.02] transition-colors duration-150"
      style={{ background: 'linear-gradient(145deg, #141418, #111115)' }}
    >
      {/* Top accent bar */}
      <div className={`h-[2px] ${accent}`} />

      <div className="p-4 flex justify-between gap-3">
        {/* Left */}
        <div className="flex-1 min-w-0 space-y-2">
          <p className="font-semibold text-sm text-zinc-100 truncate leading-snug">
            {m.productName ?? <span className="italic text-zinc-600">Unknown</span>}
          </p>

          <div className="flex items-center gap-2 flex-wrap">
            <MovementBadge type={m.eventType} />
            {m.reason && (
              <span className="text-[11px] text-zinc-500 capitalize font-mono">{m.reason}</span>
            )}
          </div>

          <div className="flex items-center gap-3 text-[11px] text-zinc-600 font-mono">
            <span>{formatDate(m.createdAt)}</span>
            <span className="text-zinc-700">·</span>
            <span>by {m.createdBy ?? 'system'}</span>
          </div>
        </div>

        {/* Right */}
        <div className="flex-none flex flex-col items-end justify-between text-right">
          <div className="text-lg leading-none">
            <QtyCell quantity={m.quantity} />
          </div>
          <p className="text-[10px] text-zinc-600 font-mono mt-1">{formatTime(m.createdAt)}</p>
        </div>
      </div>
    </li>
  )
}

// ── Desktop table styles ──────────────────────────────────────────────────────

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

// ── Page ──────────────────────────────────────────────────────────────────────

export default function StockMovementsPage() {
  const [searchParams] = useSearchParams()
  const productIdFilter = searchParams.get('productId')

  const [movements, setMovements] = useState([])
  const [loading, setLoading] = useState(true)
  const [typeFilter, setTypeFilter] = useState(null)
  const [search, setSearch] = useState('')

  useEffect(() => {
    getStockMovements().then(data => {
      setMovements(data)
      setLoading(false)
    })
  }, [])

  const filtered = useMemo(() => {
    let rows = movements
    if (productIdFilter) rows = rows.filter(m => m.productId === productIdFilter)
    if (typeFilter) rows = rows.filter(m => m.eventType === typeFilter)
    if (search.trim()) {
      const q = search.toLowerCase()
      rows = rows.filter(m =>
        (m.productName ?? '').toLowerCase().includes(q) ||
        (m.reason ?? '').toLowerCase().includes(q) ||
        (m.createdBy ?? '').toLowerCase().includes(q)
      )
    }
    return rows
  }, [movements, productIdFilter, typeFilter, search])

  const pagination = usePagination(filtered)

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

      <div className="relative mx-auto max-w-screen-sm px-4 py-6 pb-24 space-y-6 lg:max-w-screen-lg">

        {/* ── Header ── */}
        <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-[10px] font-semibold tracking-[0.25em] uppercase text-zinc-600 mb-1">
              Inventory
            </p>
            <h1
              className="text-2xl font-black text-white tracking-tight"
              style={{ fontFamily: '"DM Mono", "IBM Plex Mono", monospace' }}
            >
              Stock Movements
            </h1>
            <p className="text-xs text-zinc-500 font-mono mt-1">
              {productIdFilter ? (
                <>
                  Filtered by product ·{' '}
                  <a href="/stock-movements" className="text-sky-400 hover:text-sky-300 underline underline-offset-2 transition-colors">
                    Show all
                  </a>
                </>
              ) : (
                'Full audit trail of every stock change'
              )}
            </p>
          </div>

          {/* Record count badge */}
          {!loading && (
            <div className="mt-1 flex-none">
              <span className="text-[10px] font-mono text-zinc-600 bg-zinc-800/60 border border-zinc-800 rounded-md px-2.5 py-1.5">
                {filtered.length} record{filtered.length !== 1 ? 's' : ''}
              </span>
            </div>
          )}
        </div>

        {/* ── Filters ── */}
        <div
          className="rounded-2xl border border-zinc-800 overflow-hidden"
          style={{ background: 'linear-gradient(145deg, #141418, #111115)' }}
        >
          <div className="px-5 py-4 border-b border-zinc-800/70">
            <p className="text-[10px] font-semibold tracking-[0.2em] uppercase text-zinc-600">Filters</p>
          </div>

          <div className="px-5 py-4 flex flex-col gap-4 lg:flex-row lg:items-center">
            {/* Type filter pills */}
            <div className="flex gap-2 overflow-x-auto scrollbar-none pb-0.5 flex-1">
              {FILTER_OPTIONS.map(opt => (
                <button
                  key={String(opt.value)}
                  onClick={() => setTypeFilter(opt.value)}
                  className={[
                    'flex-none px-3 py-1.5 rounded-lg text-[11px] font-bold tracking-wide transition-all duration-150',
                    typeFilter === opt.value
                      ? 'bg-white text-zinc-900 shadow'
                      : 'bg-zinc-800/60 text-zinc-500 border border-zinc-800 hover:border-zinc-700 hover:text-zinc-300',
                  ].join(' ')}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Divider */}
            <div className="hidden lg:block w-px h-6 bg-zinc-800" />

            {/* Search */}
            <div className="relative lg:w-60 flex-none">
              <svg
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-600 pointer-events-none"
                width="14" height="14" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
              >
                <circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" />
              </svg>
              <input
                type="search"
                placeholder="Product, reason, user…"
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-zinc-800 bg-zinc-900/80 text-white placeholder:text-zinc-600 text-sm outline-none focus:ring-1 focus:ring-zinc-600 focus:border-zinc-600 transition font-mono"
              />
            </div>
          </div>
        </div>

        {/* ── Content ── */}
        {loading ? (
          <div className="flex items-center justify-center py-20">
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

        ) : filtered.length === 0 ? (
          <div
            className="rounded-2xl border border-zinc-800 py-20 flex flex-col items-center gap-3"
            style={{ background: 'linear-gradient(145deg, #141418, #111115)' }}
          >
            <div className="h-12 w-12 rounded-2xl border border-zinc-800 bg-zinc-900 flex items-center justify-center">
              <span className="text-xl">🔍</span>
            </div>
            <p className="text-xs text-zinc-600 font-mono">// No stock movements found.</p>
            {(typeFilter || search) && (
              <button
                onClick={() => { setTypeFilter(null); setSearch('') }}
                className="mt-1 text-[11px] font-bold text-sky-400 hover:text-sky-300 tracking-wide transition-colors underline underline-offset-2"
              >
                Clear filters
              </button>
            )}
          </div>

        ) : (
          <>
            {/* ── Mobile cards ── */}
            <ul className="lg:hidden space-y-3">
              {pagination.page.map(m => (
                <MovementCard key={m.id} m={m} />
              ))}
            </ul>

            <div className="lg:hidden rounded-2xl border border-zinc-800 overflow-hidden" style={{ background: 'linear-gradient(145deg, #141418, #111115)' }}>
              <Pagination {...pagination} />
            </div>

            {/* ── Desktop table ── */}
            <div
              className="hidden lg:block overflow-x-auto rounded-2xl border border-zinc-800 overflow-hidden"
              style={{ background: 'linear-gradient(145deg, #141418, #111115)' }}
            >
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    <th style={th}>Time</th>
                    <th style={th}>Product</th>
                    <th style={th}>Type</th>
                    <th style={{ ...th, textAlign: 'right' }}>Quantity</th>
                    <th style={th}>Reason</th>
                    <th style={th}>User</th>
                  </tr>
                </thead>
                <tbody>
                  {pagination.page.map(m => (
                    <tr
                      key={m.id}
                      style={{ background: 'transparent', transition: 'background 0.15s' }}
                      onMouseEnter={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.02)' }}
                      onMouseLeave={e => { e.currentTarget.style.background = 'transparent' }}
                    >
                      <td style={{ ...td, minWidth: 130 }}>
                        <p className="text-zinc-300 font-semibold" style={{ fontSize: 12 }}>{formatDate(m.createdAt)}</p>
                        <p style={{ fontSize: 11, color: '#52525b', marginTop: 2 }}>{formatTime(m.createdAt)}</p>
                      </td>
                      <td style={{ ...td, color: '#e4e4e7', fontWeight: 600, maxWidth: 200 }}>
                        <span className="truncate block">
                          {m.productName ?? <span style={{ fontStyle: 'italic', color: '#52525b' }}>Unknown</span>}
                        </span>
                      </td>
                      <td style={td}>
                        <MovementBadge type={m.eventType} />
                      </td>
                      <td style={{ ...td, textAlign: 'right' }}>
                        <QtyCell quantity={m.quantity} />
                      </td>
                      <td style={{ ...td, color: '#52525b', textTransform: 'capitalize' }}>
                        {m.reason ?? '—'}
                      </td>
                      <td style={{ ...td, color: '#52525b' }}>
                        {m.createdBy ?? 'system'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="border-t border-zinc-800/60">
                <Pagination {...pagination} />
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}