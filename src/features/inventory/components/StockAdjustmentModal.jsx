import { useState, useEffect } from 'react'
import { STOCK_ADJUST_REASONS } from '../types/product'

const EMPTY_FORM = {
  adjustType: 'add',   // 'add' | 'remove'
  quantity: '',
  reason: '',
}

export default function StockAdjustmentModal({ isOpen, onClose, onSubmit, product, isSubmitting }) {
  const [form, setForm] = useState(EMPTY_FORM)

  useEffect(() => {
    if (isOpen) setForm(EMPTY_FORM)
  }, [isOpen])

  if (!isOpen || !product) return null

  const qty = form.quantity === '' ? NaN : Math.abs(Number(form.quantity))
  const delta = isNaN(qty) ? NaN : form.adjustType === 'add' ? qty : -qty
  const newStock = isNaN(delta) ? null : product.stock + delta
  const wouldGoNegative = newStock !== null && newStock < 0
  const canSubmit = !isNaN(qty) && qty > 0 && form.reason !== '' && !wouldGoNegative && !isSubmitting

  function handleChange(e) {
    const { name, value } = e.target
    setForm(prev => ({ ...prev, [name]: value }))
  }

  function handleSubmit(e) {
    e.preventDefault()
    if (!canSubmit) return
    onSubmit({ delta, reason: form.reason })
  }

  const stockColorClass =
    product.stock <= 0  ? 'text-red-400'    :
    product.stock <= 5  ? 'text-red-400'    :
    product.stock <= 10 ? 'text-yellow-400' :
    'text-slate-100'

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[420px] bg-slate-900 border border-slate-800 rounded-t-2xl sm:rounded-2xl shadow-lg max-h-[90vh] overflow-y-auto p-5 pb-10 modal-enter"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-white">Adjust Stock</h2>
          <button
            onClick={onClose}
            className="h-10 w-10 flex items-center justify-center rounded-full text-slate-400 hover:bg-slate-800 transition"
          >
            ✕
          </button>
        </div>

        <div className="mb-4">
          <p className="text-base font-semibold text-white truncate">{product.name}</p>
          <p className="text-sm text-slate-400 mt-0.5">
            Current stock:{' '}
            <span className={`font-bold ${stockColorClass}`}>
              {product.stock} {product.unit}
            </span>
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">

          {/* Adjustment Type toggle */}
          <div>
            <label className="block text-xs text-slate-400 mb-2">
              Adjustment Type <span className="text-red-400">*</span>
            </label>
            <div className="grid grid-cols-2 gap-2">
              {[
                { value: 'add',    label: '+ Add Stock',    activeClass: 'bg-indigo-500 border-indigo-500 text-white' },
                { value: 'remove', label: '− Remove Stock', activeClass: 'bg-red-500 border-red-500 text-white'   },
              ].map(opt => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setForm(prev => ({ ...prev, adjustType: opt.value }))}
                  className={[
                    'min-h-[44px] text-sm font-semibold rounded-xl border transition',
                    form.adjustType === opt.value
                      ? opt.activeClass
                      : 'border-slate-700 bg-slate-800 text-slate-400 hover:bg-slate-700',
                  ].join(' ')}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Quantity input */}
          <div>
            <label className="block text-xs text-slate-400 mb-1">
              Quantity <span className="text-red-400">*</span>
            </label>
            <input
              type="number"
              name="quantity"
              value={form.quantity}
              onChange={handleChange}
              min="1"
              step="1"
              placeholder="e.g. 24"
              autoFocus
              className="w-full px-3 py-2 text-sm bg-slate-800 border border-slate-700 rounded-xl text-white placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-indigo-500 tabular-nums"
            />
          </div>

          {/* Reason */}
          <div>
            <label className="block text-xs text-slate-400 mb-1">
              Reason <span className="text-red-400">*</span>
            </label>
            <select
              name="reason"
              value={form.reason}
              onChange={handleChange}
              className="w-full px-3 py-2 text-sm bg-slate-800 border border-slate-700 rounded-xl text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">Select a reason…</option>
              {STOCK_ADJUST_REASONS.map(r => (
                <option key={r} value={r}>
                  {r.charAt(0).toUpperCase() + r.slice(1)}
                </option>
              ))}
            </select>
          </div>

          {/* Preview */}
          {newStock !== null && (
            <div className={[
              'rounded-xl px-4 py-3 text-sm',
              wouldGoNegative
                ? 'bg-red-500/10 border border-red-500/20'
                : 'bg-slate-800 border border-slate-700',
            ].join(' ')}>
              {wouldGoNegative ? (
                <p className="text-red-400 font-medium">
                  Cannot remove {qty} {product.unit} — only {product.stock} in stock.
                </p>
              ) : (
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">New stock after adjustment</span>
                  <span className="font-bold text-slate-100 tabular-nums">
                    {newStock} {product.unit}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Action buttons */}
          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 text-sm font-semibold text-slate-300 bg-slate-800 rounded-xl hover:bg-slate-700 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!canSubmit}
              className="min-h-[44px] px-4 py-2 text-sm font-semibold text-white bg-indigo-500 rounded-xl hover:bg-indigo-600 active:scale-95 transition disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {isSubmitting ? 'Saving…' : 'Confirm'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
