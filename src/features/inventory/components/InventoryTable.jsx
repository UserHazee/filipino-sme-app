import { adjustStock } from '../services/productService'
import { recordSale } from '../../sales/services/salesService'

function formatDate(isoString) {
  if (!isoString) return '—'
  return new Date(isoString).toLocaleDateString('en-PH', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

const SYNC_BADGE = {
  pending: { label: 'Pending Sync', classes: 'bg-yellow-100 text-yellow-700' },
  failed: { label: 'Failed', classes: 'bg-red-100 text-red-700' },
  synced: { label: 'Synced', classes: 'bg-green-100 text-green-700' },
}

function SyncBadge({ status }) {
  const badge = SYNC_BADGE[status] ?? SYNC_BADGE.synced
  return (
    <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${badge.classes}`}>
      {badge.label}
    </span>
  )
}

const CATEGORY_BADGE = {
  Beer: { bg: '#fff7ed', color: '#c2410c' },
  Alcohol: { bg: '#fff7ed', color: '#c2410c' },
  Cigarettes: { bg: '#fff7ed', color: '#c2410c' },
  Hygiene: { bg: '#eff6ff', color: '#1d4ed8' },
  Food: { bg: '#eff6ff', color: '#1d4ed8' },
  'Kids Toys': { bg: '#f5f3ff', color: '#6d28d9' },
}

function CategoryBadge({ category }) {
  if (!category || category === 'General') return null
  const style = CATEGORY_BADGE[category] ?? { bg: '#f3f4f6', color: '#6b7280' }
  return (
    <span style={{ background: style.bg, color: style.color, fontSize: 10, fontWeight: 600, padding: '1px 6px', borderRadius: 9999, marginLeft: 6 }}>
      {category}
    </span>
  )
}

function EssentialLowStockBadge({ product }) {
  const essential = product.category === 'Hygiene' || product.category === 'Food'
  const low = product.stock <= (product.lowStockThreshold ?? 5)
  if (!essential || !low) return null
  return (
    <span style={{ background: '#fef2f2', color: '#b91c1c', fontSize: 10, fontWeight: 700, padding: '1px 6px', borderRadius: 9999, marginLeft: 6 }}>
      ESSENTIAL LOW STOCK
    </span>
  )
}

export default function InventoryTable({ products, syncStatusMap, onRowClick, onStockChange }) {
  async function handleAdjust(e, productId, delta) {
    e.stopPropagation()
    if (delta < 0) {
      await recordSale({ productId, quantity: 1, branchId: 'main' })
    } else {
      await adjustStock(productId, delta)
    }
    onStockChange?.()
  }

  if (!products || products.length === 0) {
    return (
      <p className="text-sm text-gray-500 py-12 text-center">No products found.</p>
    )
  }

  return (
    <div className="overflow-x-auto">
      <table className="table-auto min-w-full text-sm text-gray-700">
        <thead className="bg-gray-100 text-xs font-semibold text-gray-500 uppercase tracking-wide border-b border-gray-200">
          <tr>
            <th className="px-4 py-3 text-left">Product Name</th>
            <th className="px-4 py-3 text-right">Stock</th>
            <th className="px-4 py-3 text-left">Last Updated</th>
            <th className="px-4 py-3 text-left">Status</th>
          </tr>
        </thead>
        <tbody>
          {products.map((product, index) => (
            <tr
              key={product.id}
              onClick={() => onRowClick?.(product)}
              className={`cursor-pointer transition-colors hover:bg-blue-50 ${index % 2 === 0 ? 'bg-white' : 'bg-gray-50'}`}
            >
              <td className="px-4 py-3 font-medium text-gray-900">
                {product.name || <span className="text-gray-400 italic">Unnamed</span>}
                <CategoryBadge category={product.category} />
                <EssentialLowStockBadge product={product} />
              </td>
              <td className="px-4 py-3 text-right">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <button
                    onClick={(e) => handleAdjust(e, product.id, -1)}
                    disabled={product.stock <= 0}
                    style={{ width: 22, height: 22, borderRadius: 4, border: '1px solid #d1d5db', background: '#fff', cursor: product.stock <= 0 ? 'not-allowed' : 'pointer', fontWeight: 700, lineHeight: 1, color: '#374151', opacity: product.stock <= 0 ? 0.4 : 1 }}
                  >−</button>
                  <span style={{ minWidth: 32, textAlign: 'center' }}>{product.stock} {product.unit}</span>
                  <button
                    onClick={(e) => handleAdjust(e, product.id, 1)}
                    style={{ width: 22, height: 22, borderRadius: 4, border: '1px solid #d1d5db', background: '#fff', cursor: 'pointer', fontWeight: 700, lineHeight: 1, color: '#374151' }}
                  >+</button>
                </span>
              </td>
              <td className="px-4 py-3 text-gray-500">
                {formatDate(product.updatedAt ?? product.createdAt)}
              </td>
              <td className="px-4 py-3">
                <SyncBadge status={syncStatusMap?.get(product.id) ?? 'synced'} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
