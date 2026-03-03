import { useState, useEffect, useCallback } from 'react'
import { getProducts, adjustStock, createProduct, seedProductsIfEmpty } from '../services/productService'
import { getSyncStatusByProduct, getSyncCounts } from '../services/syncService'
import { processSyncQueue } from '../../../services/syncEngine'
import InventoryTable from '../components/InventoryTable'
import StockAdjustmentModal from '../components/StockAdjustmentModal'
import ProductFormModal from '../components/ProductFormModal'
import SyncControls from '../components/SyncControls'
import useSyncStatus from '../../../hooks/useSyncStatus'

const ONLINE_BADGE = {
  online:  { label: 'Online',  classes: 'bg-green-100 text-green-700' },
  offline: { label: 'Offline', classes: 'bg-red-100 text-red-700'    },
}

export default function InventoryPage() {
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

  const syncStatus = useSyncStatus()
  const isOnline = syncStatus !== 'offline'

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

  return (
    <div className="max-w-6xl mx-auto py-8 px-6 space-y-6">

      {error && (
        <p className="text-sm text-red-600">{error}</p>
      )}

      {/* Section 1 — Header + Sync Overview Card */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 flex items-start justify-between gap-6">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Inventory</h1>
          <p className="text-sm text-gray-500 mt-0.5">Offline-first stock management</p>
        </div>

        <div className="flex items-center gap-6 text-sm flex-wrap justify-end">
          <button
            onClick={() => setShowProductModal(true)}
            className="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors"
          >
            + Add Product
          </button>
          <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${onlineBadge.classes}`}>
            {onlineBadge.label}
          </span>

          <div className="flex items-center gap-4 text-gray-500">
            <span>
              Pending:{' '}
              <span className={`font-semibold ${counts.pending > 0 ? 'text-yellow-600' : 'text-gray-800'}`}>
                {loading ? '—' : counts.pending}
              </span>
            </span>
            <span>
              Failed:{' '}
              <span className={`font-semibold ${counts.failed > 0 ? 'text-red-600' : 'text-gray-800'}`}>
                {loading ? '—' : counts.failed}
              </span>
            </span>
          </div>

          <div className="text-gray-400">
            Last sync:{' '}
            <span className="text-gray-600 font-medium">{lastSyncTime ?? '—'}</span>
          </div>

          {isSyncing && (
            <span className="text-xs text-blue-600 font-medium animate-pulse">Syncing...</span>
          )}
        </div>
      </div>

      {loading ? (
        <p className="text-sm text-gray-400 py-12 text-center">Loading...</p>
      ) : (
        <>
          {/* Section 2 — Sync Controls Card */}
          <div className="bg-white border border-gray-100 rounded-2xl shadow-sm p-4">
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-3">Sync Controls</p>
            <SyncControls
              counts={counts}
              isSyncing={isSyncing}
              isOnline={isOnline}
              onSync={runSync}
            />
          </div>

          {/* Section 3 — Inventory Table Card */}
          <div className="bg-white border border-gray-100 rounded-2xl shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100">
              <p className="text-sm font-semibold text-gray-700">
                Products
                <span className="ml-2 text-xs font-normal text-gray-400">
                  {products.length} {products.length === 1 ? 'item' : 'items'}
                </span>
              </p>
            </div>
            <InventoryTable
              products={products}
              syncStatusMap={syncStatusMap}
              onRowClick={(product) => setSelectedProduct(product)}
              onStockChange={reloadData}
            />
          </div>

          {/* Section 4 — Dev Sync Queue Panel */}
          <div className="bg-gray-50 border border-gray-200 rounded-xl overflow-hidden">
            <button
              onClick={() => setQueueOpen(o => !o)}
              className="w-full flex items-center justify-between px-4 py-3 text-sm font-medium text-gray-600 hover:bg-gray-100 transition-colors"
            >
              <span>Sync Queue <span className="text-xs font-normal text-gray-400">(Dev View)</span></span>
              <span className="text-gray-400 text-xs">{queueOpen ? '▲ Hide' : '▼ Show'}</span>
            </button>

            {queueOpen && (
              <div className="px-4 pb-4">
                {queueRows.length === 0 ? (
                  <p className="text-xs text-gray-400 font-mono py-2">No pending sync jobs.</p>
                ) : (
                  <table className="w-full text-xs font-mono">
                    <thead>
                      <tr className="text-gray-400 border-b border-gray-200">
                        <th className="text-left py-2 pr-4">Product ID</th>
                        <th className="text-left py-2 pr-4">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {queueRows.map(({ productId, status }) => (
                        <tr key={productId} className="text-gray-600">
                          <td className="py-1.5 pr-4 truncate max-w-[200px]">{productId}</td>
                          <td className={`py-1.5 ${status === 'pending' ? 'text-yellow-600' : status === 'failed' ? 'text-red-600' : 'text-green-600'}`}>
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

          {/* Section 5 — Activity Log Panel */}
          <div className="bg-white border border-gray-100 rounded-2xl shadow-sm">
            <div className="px-5 py-4 border-b border-gray-100">
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide">Activity Log</p>
            </div>
            <div className="max-h-[200px] overflow-y-auto px-5 py-3 space-y-2">
              {lastSyncTime ? (
                <p className="text-xs text-gray-500 font-mono">
                  [{lastSyncTime}] Sync completed — {counts.pending} pending, {counts.failed} failed
                </p>
              ) : (
                <p className="text-xs text-gray-400 font-mono">No activity yet. Trigger a sync to see entries.</p>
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
    </div>
  )
}
