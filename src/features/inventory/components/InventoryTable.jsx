function formatDate(isoString) {
  if (!isoString) return '—'
  return new Date(isoString).toLocaleDateString('en-PH', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

const SYNC_BADGE = {
  pending: { label: 'Pending', classes: 'bg-yellow-500/15 text-yellow-400' },
  failed:  { label: 'Failed',  classes: 'bg-red-500/15 text-red-400'      },
  synced:  { label: 'Synced',  classes: 'bg-green-500/15 text-green-400'  },
}

function SyncBadge({ status }) {
  const badge = SYNC_BADGE[status] ?? SYNC_BADGE.synced
  return (
    <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold ${badge.classes}`}>
      {badge.label}
    </span>
  )
}

const CATEGORY_COLORS = {
  Beer:        { bg: 'bg-orange-500/10', text: 'text-orange-400' },
  Alcohol:     { bg: 'bg-orange-500/10', text: 'text-orange-400' },
  Cigarettes:  { bg: 'bg-orange-500/10', text: 'text-orange-400' },
  Hygiene:     { bg: 'bg-blue-500/10',   text: 'text-blue-400'   },
  Food:        { bg: 'bg-blue-500/10',   text: 'text-blue-400'   },
  Beverages:   { bg: 'bg-cyan-500/10',   text: 'text-cyan-400'   },
  Chips:       { bg: 'bg-purple-500/10', text: 'text-purple-400' },
  'Kids Toys': { bg: 'bg-pink-500/10',   text: 'text-pink-400'   },
}

function CategoryBadge({ category }) {
  if (!category || category === 'General') return null
  const style = CATEGORY_COLORS[category] ?? { bg: 'bg-slate-700', text: 'text-slate-400' }
  return (
    <span className={`inline-flex items-center rounded-full px-1.5 py-0.5 text-[9px] font-semibold ml-1.5 ${style.bg} ${style.text}`}>
      {category}
    </span>
  )
}

function EssentialLowStockBadge({ product }) {
  const essential = product.category === 'Hygiene' || product.category === 'Food'
  const low = product.stock <= (product.lowStockThreshold ?? 5)
  if (!essential || !low) return null
  return (
    <span className="inline-flex items-center rounded-full px-1.5 py-0.5 text-[9px] font-bold ml-1.5 bg-red-500/15 text-red-400">
      ESSENTIAL LOW
    </span>
  )
}

/** Returns Tailwind text color class based on stock level relative to threshold. */
function stockColorClass(stock, threshold = 5) {
  if (stock <= 0)         return 'text-red-400 font-bold'
  if (stock <= threshold) return 'text-red-400 font-semibold'
  if (stock <= threshold * 2) return 'text-yellow-400 font-semibold'
  return 'text-green-400'
}

export default function InventoryTable({ products, syncStatusMap, onRowClick, onViewHistory }) {
  if (!products || products.length === 0) {
    return (
      <p className="text-sm text-slate-400 py-12 text-center">No products found.</p>
    )
  }

  return (
    <div className="overflow-x-auto">
      {/* ── Desktop table (lg+) ── */}
      <table className="hidden lg:table table-auto min-w-full text-sm">
        <thead className="border-b border-slate-800">
          <tr className="text-xs font-semibold text-slate-400">
            <th className="px-4 py-3 text-left">Product</th>
            <th className="px-4 py-3 text-right">Stock</th>
            <th className="px-4 py-3 text-right">Threshold</th>
            <th className="px-4 py-3 text-left">Last Updated</th>
            <th className="px-4 py-3 text-left">Status</th>
            <th className="px-4 py-3 text-center">Actions</th>
          </tr>
        </thead>
        <tbody>
          {products.map((product) => {
            const threshold = product.lowStockThreshold ?? 5
            return (
              <tr
                key={product.id}
                className="border-b border-slate-800 hover:bg-slate-800 transition"
              >
                {/* Name */}
                <td className="px-4 py-3">
                  <span className="font-medium text-slate-100">
                    {product.name || <span className="text-slate-600 italic">Unnamed</span>}
                  </span>
                  <CategoryBadge category={product.category} />
                  <EssentialLowStockBadge product={product} />
                </td>

                {/* Stock */}
                <td className="px-4 py-3 text-right">
                  <span className={`tabular-nums ${stockColorClass(product.stock, threshold)}`}>
                    {product.stock}
                  </span>
                  <span className="text-slate-500 text-xs ml-1">{product.unit}</span>
                </td>

                {/* Threshold */}
                <td className="px-4 py-3 text-right">
                  <span className="text-slate-400 tabular-nums text-xs">{threshold}</span>
                </td>

                {/* Last Updated */}
                <td className="px-4 py-3 text-slate-400 text-xs">
                  {formatDate(product.updatedAt ?? product.createdAt)}
                </td>

                {/* Sync Status */}
                <td className="px-4 py-3">
                  <SyncBadge status={syncStatusMap?.get(product.id) ?? 'synced'} />
                </td>

                {/* Actions */}
                <td className="px-4 py-3 text-center">
                  <div className="inline-flex items-center gap-2">
                    <button
                      onClick={() => onRowClick?.(product)}
                      className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 text-xs font-semibold text-white bg-indigo-500 rounded-xl hover:bg-indigo-600 active:scale-95 transition"
                    >
                      <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M11.5 2.5a2.121 2.121 0 013 3L5 15l-4 1 1-4L11.5 2.5z" />
                      </svg>
                      Adjust
                    </button>
                    <button
                      onClick={() => onViewHistory?.(product)}
                      className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 text-xs font-semibold text-slate-300 bg-slate-800 border border-slate-700 rounded-xl hover:bg-slate-700 active:scale-95 transition"
                    >
                      <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="8" cy="8" r="7" />
                        <polyline points="8 4 8 8 10.5 10.5" />
                      </svg>
                      History
                    </button>
                  </div>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>

      {/* ── Mobile card grid (< lg) ── */}
      <ul className="lg:hidden grid grid-cols-2 gap-4 p-0">
        {products.map((product) => {
          const threshold = product.lowStockThreshold ?? 5
          const syncStatus = syncStatusMap?.get(product.id) ?? 'synced'
          const badge = SYNC_BADGE[syncStatus] ?? SYNC_BADGE.synced
          return (
            <li
              key={product.id}
              className="bg-slate-900 border border-slate-800 rounded-2xl shadow-lg p-4 space-y-3 flex flex-col hover:bg-slate-800 transition"
            >
              {/* Top row: name + sync badge */}
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-slate-100 leading-snug text-sm truncate">
                    {product.name || <span className="text-slate-600 italic">Unnamed</span>}
                  </p>
                  <div className="flex flex-wrap items-center gap-1 mt-0.5">
                    <CategoryBadge category={product.category} />
                    <EssentialLowStockBadge product={product} />
                  </div>
                </div>
                <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold flex-none ${badge.classes}`}>
                  {badge.label}
                </span>
              </div>

              {/* Stock + Threshold row */}
              <div className="flex items-end justify-between">
                <div>
                  <p className="text-xs text-slate-400 mb-0.5">Stock</p>
                  <div className="flex items-baseline gap-1">
                    <span className={`text-lg font-semibold tabular-nums leading-none ${stockColorClass(product.stock, threshold)}`}>
                      {product.stock}
                    </span>
                    <span className="text-xs text-slate-400">{product.unit ?? 'pcs'}</span>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-xs text-slate-400 mb-0.5">Threshold</p>
                  <span className="text-sm text-slate-400 tabular-nums">{threshold}</span>
                </div>
              </div>

              {/* Last Updated */}
              <p className="text-xs text-slate-400">
                {formatDate(product.updatedAt ?? product.createdAt)}
              </p>

              {/* Action buttons */}
              <div className="flex items-center gap-2 pt-1 mt-auto">
                <button
                  onClick={() => onRowClick?.(product)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 text-xs font-semibold text-white bg-indigo-500 rounded-xl hover:bg-indigo-600 active:scale-95 transition"
                >
                  <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M11.5 2.5a2.121 2.121 0 013 3L5 15l-4 1 1-4L11.5 2.5z" />
                  </svg>
                  Adjust
                </button>
                <button
                  onClick={() => onViewHistory?.(product)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 text-xs font-semibold text-slate-300 bg-slate-800 border border-slate-700 rounded-xl hover:bg-slate-700 active:scale-95 transition"
                >
                  <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="8" cy="8" r="7" />
                    <polyline points="8 4 8 8 10.5 10.5" />
                  </svg>
                  History
                </button>
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
