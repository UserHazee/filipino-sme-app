import { useState, useEffect, useCallback, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { getProducts, adjustStock, createProduct, seedProductsIfEmpty } from '../services/productService'
import { getSyncStatusByProduct, getSyncCounts } from '../services/syncService'
import { processSyncQueue } from '../../../services/syncEngine'
import InventoryTable from '../components/InventoryTable'
import StockAdjustmentModal from '../components/StockAdjustmentModal'
import ProductFormModal from '../components/ProductFormModal'
import SyncControls from '../components/SyncControls'
import useSyncStatus from '../../../hooks/useSyncStatus'
import usePagination from '../../../hooks/usePagination'
import Pagination from '../../../components/Pagination'

const ONLINE_BADGE = {
  online: { label: 'Online', classes: 'bg-emerald-400/10 text-emerald-400 ring-1 ring-emerald-400/20' },
  offline: { label: 'Offline', classes: 'bg-red-400/10 text-red-400 ring-1 ring-red-400/20' },
}

export default function InventoryPage() {
  const navigate = useNavigate()
  const [products, setProducts] = useState([])
  const [syncStatusMap, setSyncStatusMap] = useState(new Map())
  const [counts, setCounts] = useState({ pending: 0, failed: 0 })
  const [isSyncing, setIsSyncing] = useState(false)
  const [selectedProduct, setSelectedProduct] = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [lastSyncTime, setLastSyncTime] = useState(null)
  const [queueOpen, setQueueOpen] = useState(false)
  const [showProductModal, setShowProductModal] = useState(false)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')

  const syncStatus = useSyncStatus()
  const isOnline = syncStatus !== 'offline'

  const filtered = useMemo(() => products.filter(p => {
    const matchesSearch = p.name?.toLowerCase().includes(search.toLowerCase())
    if (!matchesSearch) return false
    if (filter === 'out') return p.stock <= 0
    if (filter === 'low') return p.stock > 0 && p.stock <= (p.lowStockThreshold ?? 5)
    return true
  }), [products, search, filter])

  const pagination = usePagination(filtered)

  const reloadData = useCallback(async () => {
    const [data, statusMap, syncCounts] = await Promise.all([
      getProducts(),
      getSyncStatusByProduct(),
      getSyncCounts(),
    ])
    setProducts(data)
    setSyncStatusMap(statusMap)
    setCounts(syncCounts)
  }, [])

  useEffect(() => {
    async function load() {
      try {
        await seedProductsIfEmpty()
        await reloadData()
      } catch (err) {
        setError(err.message)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [reloadData])

  const runSync = useCallback(async () => {
    if (isSyncing || !isOnline) return
    setIsSyncing(true)
    try {
      await processSyncQueue()
      await reloadData()
      setLastSyncTime(new Date().toLocaleTimeString('en-PH'))
    } catch (err) {
      console.error('[InventoryPage] Sync failed:', err)
    } finally {
      setIsSyncing(false)
    }
  }, [isSyncing, isOnline, reloadData])

  useEffect(() => {
    if (isOnline && counts.pending > 0 && !isSyncing) {
      runSync()
    }
  }, [counts.pending, isOnline]) // eslint-disable-line react-hooks/exhaustive-deps

  async function handleAdjustSubmit({ delta, reason }) {
    setIsSubmitting(true)
    try {
      await adjustStock(selectedProduct.id, delta, reason)
      await reloadData()
      setSelectedProduct(null)
    } catch (err) {
      console.error('Stock adjustment failed:', err)
    } finally {
      setIsSubmitting(false)
    }
  }

  const queueRows = Array.from(syncStatusMap.entries()).map(([productId, status]) => ({
    productId,
    status,
  }))

  const onlineBadge = ONLINE_BADGE[isOnline ? 'online' : 'offline']

  async function handleCreateProduct(formData) {
    try {
      await createProduct(formData)
      setShowProductModal(false)
      await reloadData()
    } catch (err) {
      console.error(err)
    }
  }

  const totalProducts = products.length
  const lowStockCount = products.filter(p => p.stock > 0 && p.stock <= (p.lowStockThreshold ?? 5)).length
  const outOfStockCount = products.filter(p => p.stock <= 0).length

  // ── Render ───────────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen" style={{ background: '#0c0c0f' }}>

      {/* Subtle grid background — matches Dashboard */}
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

        {/* ── Error Banner ── */}
        {error && (
          <div className="flex items-center gap-3 rounded-xl border border-red-900/50 bg-red-950/30 px-4 py-3">
            <span className="text-red-400 text-sm">⚠</span>
            <p className="text-sm text-red-400">{error}</p>
          </div>
        )}

        {/* ── Header ── */}
        <div className="flex items-start justify-between">
          <div>
            <p className="text-[10px] font-semibold tracking-[0.25em] uppercase text-zinc-600 mb-1">
              Stock Management
            </p>
            <h1
              className="text-2xl font-black text-white tracking-tight"
              style={{ fontFamily: '"DM Mono", "IBM Plex Mono", monospace' }}
            >
              Inventory
            </h1>
            <p className="text-xs text-zinc-500 mt-1 font-mono">Offline-first stock management</p>
          </div>

          <div className="flex items-center gap-2 flex-wrap mt-1 justify-end">
            {/* Syncing indicator */}
            {isSyncing && (
              <div className="flex items-center gap-1.5 rounded-full border border-sky-900/50 bg-sky-950/30 px-3 py-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-sky-400 animate-pulse" />
                <span className="text-[10px] font-bold tracking-widest uppercase text-sky-400">Syncing</span>
              </div>
            )}

            {/* Online/Offline badge */}
            <span className={`inline-flex items-center rounded-full px-3 py-1.5 text-[10px] font-bold tracking-widest uppercase ${onlineBadge.classes}`}>
              {onlineBadge.label}
            </span>

            {/* Add Product — desktop (moved to Product List card header) */}
          </div>
        </div>

        {/* ── Summary KPI Cards ── */}
        <div>
          {/* Section label */}
          <div className="flex items-center gap-3 mb-3">
            <span className="text-[10px] font-semibold tracking-[0.2em] uppercase text-zinc-500">Stock Overview</span>
            <div className="flex-1 h-px bg-zinc-800" />
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {/* Total Products */}
            <div className="relative overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900 p-5 flex flex-col gap-3">
              <div className="absolute top-0 left-0 right-0 h-[2px] bg-zinc-600" />
              <p className="text-[10px] font-semibold tracking-[0.18em] uppercase text-zinc-500">Total Products</p>
              <p className="text-2xl font-bold tabular-nums tracking-tight text-white font-mono">
                {loading ? '—' : totalProducts}
              </p>
            </div>

            {/* Low Stock */}
            <div className="relative overflow-hidden rounded-2xl border border-amber-900/40 bg-zinc-900 p-5 flex flex-col gap-3">
              <div className="absolute top-0 left-0 right-0 h-[2px] bg-amber-400" />
              <p className="text-[10px] font-semibold tracking-[0.18em] uppercase text-zinc-500">Low Stock</p>
              <p className="text-2xl font-bold tabular-nums tracking-tight text-amber-400 font-mono">
                {loading ? '—' : lowStockCount}
              </p>
            </div>

            {/* Out of Stock */}
            <div className="relative overflow-hidden rounded-2xl border border-red-900/40 bg-zinc-900 p-5 flex flex-col gap-3">
              <div className="absolute top-0 left-0 right-0 h-[2px] bg-red-400" />
              <p className="text-[10px] font-semibold tracking-[0.18em] uppercase text-zinc-500">Out of Stock</p>
              <p className="text-2xl font-bold tabular-nums tracking-tight text-red-400 font-mono">
                {loading ? '—' : outOfStockCount}
              </p>
            </div>
          </div>
        </div>

        {/* ── Search + Filters ── */}
        <div
          className="rounded-2xl border border-zinc-800 overflow-hidden"
          style={{ background: 'linear-gradient(145deg, #141418, #111115)' }}
        >
          {/* Search row */}
          <div className="px-5 pt-5 pb-4">
            <label className="text-[10px] font-semibold tracking-[0.2em] uppercase text-zinc-600 block mb-2">
              Search
            </label>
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
                placeholder="Search products…"
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="w-full rounded-xl border border-zinc-800 bg-zinc-900/80 pl-9 pr-4 py-3 text-sm text-white placeholder:text-zinc-600 outline-none focus:ring-1 focus:ring-zinc-600 focus:border-zinc-600 transition-all duration-150 font-mono"
              />
            </div>
          </div>

          {/* Filter pills row */}
          <div className="px-5 pb-5 border-t border-zinc-800/60 pt-4">
            <label className="text-[10px] font-semibold tracking-[0.2em] uppercase text-zinc-600 block mb-3">
              Filter
            </label>
            <div className="flex items-center gap-2 flex-wrap">
              {[
                { key: 'all', label: 'All', dot: null },
                { key: 'low', label: 'Low Stock', dot: 'bg-amber-400' },
                { key: 'out', label: 'Out of Stock', dot: 'bg-red-400' },
              ].map(({ key, label, dot }) => (
                <button
                  key={key}
                  onClick={() => setFilter(key)}
                  className={[
                    'inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold tracking-wide transition-all duration-150 active:scale-[0.97]',
                    filter === key
                      ? 'bg-white text-zinc-900 shadow-lg shadow-white/5'
                      : 'bg-zinc-800/60 text-zinc-500 border border-zinc-800 hover:border-zinc-700 hover:text-zinc-200 hover:bg-zinc-800',
                  ].join(' ')}
                >
                  {dot && (
                    <span className={`h-1.5 w-1.5 rounded-full flex-none ${dot} ${filter === key ? 'opacity-60' : ''}`} />
                  )}
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* ── Loading State ── */}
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
        ) : (
          <>
            {/* ── Sync Controls ── */}
            <div
              className="rounded-2xl border border-zinc-800 overflow-hidden"
              style={{ background: 'linear-gradient(145deg, #141418, #111115)' }}
            >
              {/* Header row */}
              <div className="px-5 py-4 border-b border-zinc-800/70 flex items-center justify-between">
                <p className="text-sm font-bold text-white tracking-tight">Sync Controls</p>
                <div className="flex items-center gap-4 text-[11px] font-mono">
                  <span className="text-zinc-500">
                    Pending:{' '}
                    <span className={`font-bold ${counts.pending > 0 ? 'text-amber-400' : 'text-zinc-400'}`}>
                      {counts.pending}
                    </span>
                  </span>
                  <span className="text-zinc-500">
                    Failed:{' '}
                    <span className={`font-bold ${counts.failed > 0 ? 'text-red-400' : 'text-zinc-400'}`}>
                      {counts.failed}
                    </span>
                  </span>
                  <span className="text-zinc-500">
                    Last:{' '}
                    <span className="text-zinc-400 font-bold">{lastSyncTime ?? '—'}</span>
                  </span>
                </div>
              </div>

              <div className="px-5 py-4">
                <SyncControls
                  counts={counts}
                  isSyncing={isSyncing}
                  isOnline={isOnline}
                  onSync={runSync}
                />
              </div>
            </div>

            {/* ── Product List ── */}
            <div
              className="rounded-2xl border border-zinc-800 overflow-hidden"
              style={{ background: 'linear-gradient(145deg, #141418, #111115)' }}
            >
              {/* Card header */}
              <div className="px-5 py-4 border-b border-zinc-800/70 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div>
                    <p
                      className="text-base font-black text-white tracking-tight leading-none"
                      style={{ fontFamily: '"DM Mono", "IBM Plex Mono", monospace' }}
                    >
                      Products
                    </p>
                    <p className="text-[10px] text-zinc-600 font-mono mt-1 tracking-wide">
                      Stock · Thresholds · History
                    </p>
                  </div>
                </div>

                {/* Right side: count + add button */}
                <div className="flex items-center gap-3 flex-none">
                  <div className="text-right hidden sm:block">
                    <p className="text-lg font-black tabular-nums text-white font-mono leading-none">
                      {filtered.length}
                    </p>
                    <p className="text-[10px] text-zinc-600 tracking-wide mt-0.5">
                      {filtered.length === 1 ? 'item' : 'items'}
                    </p>
                  </div>
                  <div className="w-px h-8 bg-zinc-800 hidden sm:block" />
                  <button
                    onClick={() => setShowProductModal(true)}
                    className="hidden lg:inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-zinc-700 bg-zinc-800 text-white text-xs font-bold tracking-wide hover:bg-zinc-700 hover:border-zinc-600 active:scale-[0.97] transition-all duration-150"
                  >
                    <span className="text-sm leading-none">+</span>
                    New Product
                  </button>
                </div>
              </div>

              <InventoryTable
                products={pagination.page}
                syncStatusMap={syncStatusMap}
                onRowClick={(product) => setSelectedProduct(product)}
                onViewHistory={(product) => navigate(`/stock-movements?productId=${product.id}`)}
              />

              {/* Pagination with border separation */}
              <div className="border-t border-zinc-800/70">
                <Pagination {...pagination} />
              </div>
            </div>

            {/* ── Dev Sync Queue Panel ── */}
            <div
              className="rounded-2xl border border-zinc-800 overflow-hidden"
              style={{ background: 'linear-gradient(145deg, #141418, #111115)' }}
            >
              <button
                onClick={() => setQueueOpen(o => !o)}
                className="w-full flex items-center justify-between px-5 py-4 text-xs font-bold tracking-wide text-zinc-500 hover:bg-white/[0.02] transition-colors duration-150"
              >
                <span className="flex items-center gap-2">
                  <span className="font-mono text-zinc-600">[DEV]</span>
                  <span className="text-zinc-400">Sync Queue</span>
                </span>
                <span className="text-zinc-700 font-mono text-[10px]">{queueOpen ? '▲ hide' : '▼ show'}</span>
              </button>

              {queueOpen && (
                <div className="px-5 pb-5 border-t border-zinc-800/70">
                  {queueRows.length === 0 ? (
                    <p className="text-[11px] text-zinc-700 font-mono py-4">// No pending sync jobs.</p>
                  ) : (
                    <table className="w-full text-xs font-mono mt-4">
                      <thead>
                        <tr className="text-zinc-600 border-b border-zinc-800">
                          <th className="text-left py-2 pr-4 font-semibold tracking-wide">Product ID</th>
                          <th className="text-left py-2 font-semibold tracking-wide">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-800/60">
                        {queueRows.map(({ productId, status }) => (
                          <tr key={productId} className="text-zinc-400">
                            <td className="py-2 pr-4 truncate max-w-[200px] text-zinc-500">{productId}</td>
                            <td className={`py-2 font-bold ${status === 'pending' ? 'text-amber-400'
                                : status === 'failed' ? 'text-red-400'
                                  : 'text-emerald-400'
                              }`}>
                              {status}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              )}
            </div>

            {/* ── Activity Log ── */}
            <div
              className="rounded-2xl border border-zinc-800 overflow-hidden"
              style={{ background: 'linear-gradient(145deg, #141418, #111115)' }}
            >
              <div className="px-5 py-4 border-b border-zinc-800/70">
                <p className="text-sm font-bold text-white tracking-tight">Activity Log</p>
              </div>
              <div className="max-h-[200px] overflow-y-auto px-5 py-4 space-y-2">
                {lastSyncTime ? (
                  <p className="text-[11px] text-zinc-400 font-mono">
                    <span className="text-zinc-600">[{lastSyncTime}]</span>{' '}
                    Sync completed —{' '}
                    <span className={counts.pending > 0 ? 'text-amber-400' : 'text-zinc-400'}>{counts.pending} pending</span>
                    {', '}
                    <span className={counts.failed > 0 ? 'text-red-400' : 'text-zinc-400'}>{counts.failed} failed</span>
                  </p>
                ) : (
                  <p className="text-[11px] text-zinc-700 font-mono">// No activity yet. Trigger a sync to see entries.</p>
                )}
              </div>
            </div>
          </>
        )}

        {/* ── Modals (logic untouched) ── */}
        <StockAdjustmentModal
          isOpen={selectedProduct !== null}
          product={selectedProduct}
          onClose={() => setSelectedProduct(null)}
          onSubmit={handleAdjustSubmit}
          isSubmitting={isSubmitting}
        />

        {showProductModal && (
          <ProductFormModal
            isOpen={showProductModal}
            onClose={() => setShowProductModal(false)}
            onSubmit={handleCreateProduct}
          />
        )}

        {/* ── Floating Add Product — mobile only ── */}
        <button
          onClick={() => setShowProductModal(true)}
          className="lg:hidden fixed bottom-20 right-6 z-40 flex items-center justify-center w-14 h-14 rounded-full border border-zinc-700 bg-zinc-800 text-white shadow-2xl hover:bg-zinc-700 active:scale-95 transition-all duration-150"
          aria-label="Add Product"
        >
          <span className="text-2xl leading-none font-light">+</span>
        </button>
      </div>
    </div>
  )
}