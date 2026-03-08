const isLowStock = (product) => product.stock <= product.lowStockThreshold

function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center">
      <span className="text-5xl mb-4">📦</span>
      <p className="text-white font-semibold text-lg">No products yet</p>
      <p className="text-slate-400 text-sm mt-1">
        Add your first product to start tracking inventory.
      </p>
    </div>
  )
}

function LowStockBadge() {
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-red-500/10 text-red-300">
      Low stock
    </span>
  )
}

function ActionButton({ label, variant, onClick }) {
  const base = 'text-xs font-semibold px-3 py-2 min-h-[44px] rounded-xl transition'
  const variants = {
    edit: 'bg-slate-800 text-slate-200 hover:bg-slate-700',
    adjust: 'bg-indigo-500 text-white hover:bg-indigo-600 active:scale-95',
    delete: 'bg-red-500 text-white hover:bg-red-600 active:scale-95',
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
    <>
      <ul className="lg:hidden space-y-3">
        {products.map(product => (
          <li key={product.id} className="bg-slate-900 border border-slate-800 rounded-2xl shadow-lg p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white truncate">
                  {product.name || <span className="text-slate-500 italic">Unnamed</span>}
                </p>
                <p className="text-xs text-slate-400 mt-0.5">{product.sku || '—'}</p>
              </div>
              {isLowStock(product) && <LowStockBadge />}
            </div>
            <div className="flex items-end justify-between">
              <div>
                <p className="text-xs text-slate-400">Price</p>
                <p className="text-lg font-semibold text-white tabular-nums">
                  ₱{Number(product.sellingPrice).toLocaleString('en-PH', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-slate-400">Stock</p>
                <p className="text-lg font-semibold text-white tabular-nums">
                  {product.stock} {product.unit}
                </p>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <ActionButton label="Edit" variant="edit" onClick={() => onEdit(product)} />
              <ActionButton label="Adjust" variant="adjust" onClick={() => onAdjust(product)} />
              <ActionButton label="Delete" variant="delete" onClick={() => onDelete(product)} />
            </div>
          </li>
        ))}
      </ul>

      <div className="hidden lg:block overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900 shadow-lg">
        <table className="min-w-full text-sm text-slate-300">
          <thead>
            <tr className="text-xs font-semibold text-slate-400 border-b border-slate-800">
              <th className="px-5 py-3.5 text-left">Name</th>
              <th className="px-5 py-3.5 text-left">SKU</th>
              <th className="px-5 py-3.5 text-right">Price</th>
              <th className="px-5 py-3.5 text-right">Stock</th>
              <th className="px-5 py-3.5 text-left">Status</th>
              <th className="px-5 py-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {products.map((product) => (
              <tr key={product.id} className="hover:bg-slate-800 transition">
                <td className="px-5 py-4 font-medium text-white">
                  {product.name || <span className="text-slate-500 italic">Unnamed</span>}
                </td>
                <td className="px-5 py-4 text-slate-400 font-mono text-xs">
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
                  <div className="flex items-center justify-end gap-2">
                    <ActionButton label="Edit" variant="edit" onClick={() => onEdit(product)} />
                    <ActionButton label="Adjust" variant="adjust" onClick={() => onAdjust(product)} />
                    <ActionButton label="Delete" variant="delete" onClick={() => onDelete(product)} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}
