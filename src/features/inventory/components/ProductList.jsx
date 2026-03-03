const isLowStock = (product) => product.stock <= product.lowStockThreshold

function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center">
      <span className="text-5xl mb-4">📦</span>
      <p className="text-gray-800 font-medium text-lg">No products yet</p>
      <p className="text-gray-400 text-sm mt-1">
        Add your first product to start tracking inventory.
      </p>
    </div>
  )
}

function LowStockBadge() {
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-700">
      Low stock
    </span>
  )
}

function ActionButton({ label, variant, onClick }) {
  const base = 'text-xs font-medium px-2.5 py-1 rounded transition-colors'
  const variants = {
    edit: 'text-blue-600 hover:bg-blue-50',
    adjust: 'text-amber-600 hover:bg-amber-50',
    delete: 'text-red-600 hover:bg-red-50',
  }
  return (
    <button className={`${base} ${variants[variant]}`} onClick={onClick}>
      {label}
    </button>
  )
}

export default function ProductList({ products, onEdit, onAdjust, onDelete }) {
  if (!products || products.length === 0) return <EmptyState />

  return (
    <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white">
      <table className="min-w-full text-sm text-gray-700">
        <thead>
          <tr className="bg-gray-50 text-xs font-semibold text-gray-500 uppercase tracking-wide">
            <th className="px-5 py-3.5 text-left">Name</th>
            <th className="px-5 py-3.5 text-left">SKU</th>
            <th className="px-5 py-3.5 text-right">Price</th>
            <th className="px-5 py-3.5 text-right">Stock</th>
            <th className="px-5 py-3.5 text-left">Status</th>
            <th className="px-5 py-3.5 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {products.map((product) => (
            <tr key={product.id} className="hover:bg-gray-50 transition-colors">
              <td className="px-5 py-4 font-medium text-gray-900">
                {product.name || <span className="text-gray-400 italic">Unnamed</span>}
              </td>
              <td className="px-5 py-4 text-gray-500 font-mono text-xs">
                {product.sku || '—'}
              </td>
              <td className="px-5 py-4 text-right">
                ₱{Number(product.sellingPrice).toLocaleString('en-PH', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </td>
              <td className="px-5 py-4 text-right font-medium">
                {product.stock} {product.unit}
              </td>
              <td className="px-5 py-4">
                {isLowStock(product) && <LowStockBadge />}
              </td>
              <td className="px-5 py-4">
                <div className="flex items-center justify-end gap-1">
                  <ActionButton
                    label="Edit"
                    variant="edit"
                    onClick={() => onEdit(product)}
                  />
                  <ActionButton
                    label="Adjust"
                    variant="adjust"
                    onClick={() => onAdjust(product)}
                  />
                  <ActionButton
                    label="Delete"
                    variant="delete"
                    onClick={() => onDelete(product)}
                  />
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
