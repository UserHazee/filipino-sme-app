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
  online:  { label: 'Online',  classes: 'bg-green-500/15 text-green-400' },
  offline: { label: 'Offline', classes: 'bg-red-500/15 text-red-400'    },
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
  const [filter, setFilter] = useState('all') // 'all' | 'low' | 'out'

  const syncStatus = useSyncStatus()
  const isOnline = syncStatus !== 'offline'

  // Apply search + filter before pagination
  const filtered = useMemo(() => products.filter(p => {
    const matchesSearch = p.name?.toLowerCase().includes(search.toLowerCase())
    if (!matchesSearch) return false
    if (filter === 'out') return p.stock <= 0
    if (filter === 'low') return p.stock > 0 && p.stock <= (p.lowStockThreshold ?? 5)
    return true
  }), [products, search, filter])

  const pagination = usePagination(filtered)

  // Single source of truth: all state refreshed from one function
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

  // Central sync runner — used by both the button and auto-sync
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

  // Auto-sync: whenever counts.pending rises and we're online and not already syncing
  useEffect(() => {
    if (isOnline && counts.pending > 0 && !isSyncing) {
      runSync()
    }
  }, [counts.pending, isOnline]) // eslint-disable-line react-hooks/exhaustive-deps
  // Intentionally omitting runSync/isSyncing to avoid recursive triggering

  async function handleAdjustSubmit({ delta, reason }) {
    setIsSubmitting(true)
    try {
      await adjustStock(selectedProduct.id, delta, reason)
      // Reload first so counts reflect the new queue item,
      // then auto-sync effect will fire because counts.pending increased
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

  // Inventory summary metrics
  const totalProducts = products.length
  const lowStockCount = products.filter(p => p.stock > 0 && p.stock <= (p.lowStockThreshold ?? 5)).length
  const outOfStockCount = products.filter(p => p.stock <= 0).length

  return (
    <div className="min-h-screen bg-slate-950">
      <div className="mx-auto max-w-screen-sm px-4 py-4 pb-28 space-y-4">

        {error && (
          <p className="text-sm text-red-400 bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3">{error}</p>
        )}

        {/* ── Header ── */}
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-xl font-semibold text-white">Inventory</h1>
            <p className="text-sm text-slate-400 mt-0.5">Offline-first stock management</p>
          </div>
          <div className="flex items-center gap-2 flex-wrap mt-1 justify-end">
            {isSyncing && (
              <span className="text-xs text-indigo-400 font-medium animate-pulse">Syncing…</span>
            )}
            <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase tracking-widest ${onlineBadge.classes}`}>
              {onlineBadge.label}
            </span>
            <button
              onClick={() => setShowProductModal(true)}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 bg-indigo-500 text-white text-sm font-semibold rounded-xl hover:bg-indigo-600 active:scale-95 transition"
            >
              Add Product
            </button>
          </div>
        </div>

        {/* ── Inventory Summary ── */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: 'Total Products', value: loading ? '—' : totalProducts, color: 'text-slate-100' },
            { label: 'Low Stock',      value: loading ? '—' : lowStockCount,  color: 'text-yellow-400' },
            { label: 'Out of Stock',   value: loading ? '—' : outOfStockCount, color: 'text-red-400' },
          ].map(({ label, value, color }) => (
            <div key={label} className="bg-slate-900 border border-slate-800 rounded-2xl shadow-lg p-4 flex flex-col gap-1">
              <p className="text-xs text-slate-400">{label}</p>
              <p className={`text-lg font-semibold text-white tabular-nums ${color}`}>{value}</p>
            </div>
          ))}
        </div>

        {/* ── Search + Filters ── */}
        <div className="space-y-3">
          <input
            type="search"
            placeholder="Search products…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-white placeholder:text-slate-500 outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <div className="flex items-center gap-2">
            {[
              { key: 'all', label: 'All' },
              { key: 'low', label: 'Low Stock' },
              { key: 'out', label: 'Out of Stock' },
            ].map(({ key, label }) => (
              <button
                key={key}
                onClick={() => setFilter(key)}
                className={[
                  'min-h-[36px] px-3 py-1 rounded-full text-xs font-semibold transition',
                  filter === key
                    ? 'bg-indigo-500 text-white'
                    : 'bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-slate-300',
                ].join(' ')}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="flex flex-col items-center gap-3">
              <div className="h-6 w-6 rounded-full border-2 border-slate-700 border-t-blue-400 animate-spin" />
              <p className="text-xs text-slate-500 tracking-widest uppercase">Loading</p>
            </div>
          </div>
        ) : (
          <>
            {/* ── Sync Controls ── */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl shadow-lg p-4">
              <p className="text-sm text-slate-200 mb-3">Sync Controls</p>
              <div className="flex items-center gap-4 text-sm text-slate-400 mb-3 flex-wrap">
                <span>
                  Pending:{' '}
                  <span className={`font-semibold ${counts.pending > 0 ? 'text-yellow-400' : 'text-slate-300'}`}>
                    {counts.pending}
                  </span>
                </span>
                <span>
                  Failed:{' '}
                  <span className={`font-semibold ${counts.failed > 0 ? 'text-red-400' : 'text-slate-300'}`}>
                    {counts.failed}
                  </span>
                </span>
                <span>
                  Last sync:{' '}
                  <span className="text-slate-300 font-medium">{lastSyncTime ?? '—'}</span>
                </span>
              </div>
              <SyncControls
                counts={counts}
                isSyncing={isSyncing}
                isOnline={isOnline}
                onSync={runSync}
              />
            </div>

            {/* ── Product List ── */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl shadow-lg overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
                <p className="text-sm text-slate-200">
                  Products
                </p>
                <span className="text-xs text-slate-400">
                  {filtered.length} {filtered.length === 1 ? 'item' : 'items'}
                </span>
              </div>
              <InventoryTable
                products={pagination.page}
                syncStatusMap={syncStatusMap}
                onRowClick={(product) => setSelectedProduct(product)}
                onViewHistory={(product) => navigate(`/stock-movements?productId=${product.id}`)}
              />
              <Pagination {...pagination} />
            </div>

            {/* ── Dev Sync Queue Panel ── */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl shadow-lg overflow-hidden">
              <button
                onClick={() => setQueueOpen(o => !o)}
                className="w-full flex items-center justify-between px-4 py-3 text-sm text-slate-300 hover:bg-slate-800 transition"
              >
                <span>Sync Queue <span className="text-slate-600">(Dev)</span></span>
                <span className="text-slate-600 text-[10px]">{queueOpen ? '▲ Hide' : '▼ Show'}</span>
              </button>

              {queueOpen && (
                <div className="px-4 pb-4 border-t border-slate-800">
                  {queueRows.length === 0 ? (
                    <p className="text-xs text-slate-600 font-mono py-3">No pending sync jobs.</p>
                  ) : (
                    <table className="w-full text-xs font-mono mt-3">
                      <thead>
                        <tr className="text-slate-600 border-b border-slate-800">
                          <th className="text-left py-2 pr-4">Product ID</th>
                          <th className="text-left py-2 pr-4">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800">
                        {queueRows.map(({ productId, status }) => (
                          <tr key={productId} className="text-slate-400">
                            <td className="py-1.5 pr-4 truncate max-w-[200px]">{productId}</td>
                            <td className={`py-1.5 ${status === 'pending' ? 'text-yellow-400' : status === 'failed' ? 'text-red-400' : 'text-green-400'}`}>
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
            <div className="bg-slate-900 border border-slate-800 rounded-2xl shadow-lg overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-800">
                <p className="text-sm text-slate-200">Activity Log</p>
              </div>
              <div className="max-h-[200px] overflow-y-auto px-4 py-3 space-y-2">
                {lastSyncTime ? (
                  <p className="text-sm text-slate-400 font-mono">
                    [{lastSyncTime}] Sync completed — {counts.pending} pending, {counts.failed} failed
                  </p>
                ) : (
                  <p className="text-sm text-slate-500 font-mono">No activity yet. Trigger a sync to see entries.</p>
                )}
              </div>
            </div>
          </>
        )}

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

        {/* Floating Add Product button — mobile only */}
        <button
          onClick={() => setShowProductModal(true)}
          className="lg:hidden fixed bottom-20 right-6 z-40 flex items-center justify-center w-14 h-14 bg-indigo-500 text-white rounded-full shadow-lg hover:bg-indigo-600 active:scale-95 transition"
          aria-label="Add Product"
        >
          <span className="text-2xl leading-none">+</span>
        </button>
      </div>
    </div>
  )
}
