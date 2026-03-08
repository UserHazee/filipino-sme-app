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

// ── Card accent: left-border color keyed by movement type ────────────────────
// Maps to a Tailwind border-l color class for the mobile card accent strip.

const CARD_ACCENT = {
  SALE:              'border-blue-400',
  RESTOCK:           'border-green-400',
  DAMAGE:            'border-red-400',
  SPOILED:           'border-orange-400',
  CORRECTION:        'border-purple-400',
  TRANSFER_OUT:      'border-yellow-400',
  TRANSFER_IN:       'border-teal-400',
  VOID_SALE:         'border-red-300',
  MANUAL_ADJUSTMENT: 'border-gray-300',
}

// ── Filter config ─────────────────────────────────────────────────────────────

const FILTER_OPTIONS = [
  { label: 'All',         value: null                         },
  { label: 'Sales',       value: MOVEMENT_TYPES.SALE          },
  { label: 'Restocks',    value: MOVEMENT_TYPES.RESTOCK       },
  { label: 'Damage',      value: MOVEMENT_TYPES.DAMAGE        },
  { label: 'Spoiled',     value: MOVEMENT_TYPES.SPOILED       },
  { label: 'Corrections', value: MOVEMENT_TYPES.CORRECTION    },
  { label: 'Transfers',   value: MOVEMENT_TYPES.TRANSFER_OUT  },
  { label: 'Voids',       value: MOVEMENT_TYPES.VOID_SALE     },
]

// ── Shared sub-components ─────────────────────────────────────────────────────

function MovementBadge({ type }) {
  const label = MOVEMENT_LABELS[type] ?? type
  const cls   = MOVEMENT_BADGE[type]  ?? 'bg-slate-800 text-slate-300'
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${cls}`}>
      {label}
    </span>
  )
}

function QtyCell({ quantity }) {
  const isNeg = quantity < 0
  return (
    <span className={`tabular-nums font-semibold ${isNeg ? 'text-red-400' : 'text-green-400'}`}>
      {isNeg ? '' : '+'}{quantity}
    </span>
  )
}

// ── Mobile movement card ──────────────────────────────────────────────────────

function MovementCard({ m }) {
  const accent = CARD_ACCENT[m.eventType] ?? 'border-gray-200'

  return (
    <li className={`bg-slate-900 rounded-2xl shadow-lg p-4 flex justify-between border border-slate-800 border-l-4 ${accent} gap-3 hover:bg-slate-800 transition`}>
      {/* Left: product + type + reason */}
      <div className="flex-1 min-w-0 space-y-1.5">
        {/* Product name */}
        <p className="font-semibold text-sm text-slate-100 truncate leading-snug">
          {m.productName ?? <span className="italic text-slate-500">Unknown</span>}
        </p>

        {/* Badge + reason */}
        <div className="flex items-center gap-2 flex-wrap">
          <MovementBadge type={m.eventType} />
          {m.reason && (
            <span className="text-xs text-slate-400 capitalize">{m.reason}</span>
          )}
        </div>

        {/* Date + user footer */}
        <div className="flex items-center gap-3 text-xs text-slate-400">
          <span>{formatDate(m.createdAt)}</span>
          <span>by {m.createdBy ?? 'system'}</span>
        </div>
      </div>

      {/* Right: quantity + time */}
      <div className="flex-none flex flex-col items-end justify-between text-right">
        <div className="text-lg font-semibold tabular-nums leading-none">
          <QtyCell quantity={m.quantity} />
        </div>
        <p className="text-xs text-slate-400 mt-1">{formatTime(m.createdAt)}</p>
      </div>
    </li>
  )
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function StockMovementsPage() {
  const [searchParams] = useSearchParams()
  const productIdFilter = searchParams.get('productId')

  const [movements, setMovements] = useState([])
  const [loading, setLoading]     = useState(true)
  const [typeFilter, setTypeFilter] = useState(null)
  const [search, setSearch]       = useState('')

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
        (m.reason      ?? '').toLowerCase().includes(q) ||
        (m.createdBy   ?? '').toLowerCase().includes(q)
      )
    }
    return rows
  }, [movements, productIdFilter, typeFilter, search])

  const pagination = usePagination(filtered)

  return (
    <div className="min-h-screen bg-slate-950">
      <div className="mx-auto max-w-screen-sm px-4 py-4 pb-24 space-y-4">

      {/* ── Header ── */}
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between mb-4">
        <div>
          <h1 className="text-xl font-semibold text-white">Stock Movements</h1>
          <p className="text-sm text-slate-400 mt-0.5">
            {productIdFilter
              ? <span>Filtered by product · <a href="/stock-movements" className="text-indigo-400 hover:text-indigo-300 underline">Show all</a></span>
              : 'Full audit trail of every stock change'}
          </p>
        </div>
        <span className="text-xs text-slate-400 sm:text-right">
          {loading ? '—' : `${filtered.length} record${filtered.length !== 1 ? 's' : ''}`}
        </span>
      </div>

      {/* ── Filters ── */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        {/* Type filter pills — scrollable on mobile */}
        <div className="flex gap-2 overflow-x-auto scrollbar-none pb-0.5">
          {FILTER_OPTIONS.map(opt => (
            <button
              key={String(opt.value)}
              onClick={() => setTypeFilter(opt.value)}
              className={[
                'min-h-[36px] flex-none rounded-full px-3 py-1 text-xs font-semibold transition',
                typeFilter === opt.value
                  ? 'bg-indigo-500 text-white shadow-sm'
                  : 'bg-slate-800 text-slate-400 hover:bg-slate-700',
              ].join(' ')}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {/* Search */}
        <div className="relative lg:ml-auto lg:w-56">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500 pointer-events-none" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z" clipRule="evenodd" />
          </svg>
          <input
            type="search"
            placeholder="Search product or reason…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white placeholder:text-slate-500 text-sm outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
      </div>

      {/* ── Content ── */}
      {loading ? (
        <p className="py-16 text-center text-sm text-slate-400">Loading movements…</p>

      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-900 py-16 text-center shadow-lg">
          <p className="text-sm text-slate-400">No stock movements found.</p>
          {(typeFilter || search) && (
            <button
              onClick={() => { setTypeFilter(null); setSearch('') }}
              className="mt-3 text-xs text-indigo-400 hover:text-indigo-300 underline"
            >
              Clear filters
            </button>
          )}
        </div>

      ) : (
        <>
          {/* ── Mobile cards (< lg) ── */}
          <ul className="lg:hidden space-y-3">
            {pagination.page.map(m => (
              <MovementCard key={m.id} m={m} />
            ))}
          </ul>

          {/* Mobile pagination */}
          <div className="lg:hidden rounded-2xl border border-slate-800 bg-slate-900 shadow-lg">
            <Pagination {...pagination} />
          </div>

          {/* ── Desktop table (lg+) ── */}
          <div className="hidden lg:block overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900 shadow-lg">
            <table className="min-w-full table-auto text-sm text-slate-300">
              <thead className="border-b border-slate-800 bg-slate-900 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3 text-left">Time</th>
                  <th className="px-4 py-3 text-left">Product</th>
                  <th className="px-4 py-3 text-left">Type</th>
                  <th className="px-4 py-3 text-right">Quantity</th>
                  <th className="px-4 py-3 text-left">Reason</th>
                  <th className="px-4 py-3 text-left">User</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {pagination.page.map(m => (
                  <tr key={m.id} className="hover:bg-slate-800/60 transition-colors">
                    <td className="px-4 py-3 whitespace-nowrap">
                      <p className="text-xs font-medium text-slate-200">{formatDate(m.createdAt)}</p>
                      <p className="text-[11px] text-slate-500">{formatTime(m.createdAt)}</p>
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-100 max-w-[180px] truncate">
                      {m.productName ?? <span className="italic text-slate-500">Unknown</span>}
                    </td>
                    <td className="px-4 py-3">
                      <MovementBadge type={m.eventType} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <QtyCell quantity={m.quantity} />
                    </td>
                    <td className="px-4 py-3 text-slate-500 capitalize">
                      {m.reason ?? '—'}
                    </td>
                    <td className="px-4 py-3 text-slate-500">
                      {m.createdBy ?? 'system'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pagination {...pagination} />
          </div>
        </>
      )}
      </div>
    </div>
  )
}
